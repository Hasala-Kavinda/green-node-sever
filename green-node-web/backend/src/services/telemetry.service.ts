import { Reading, IReading } from '../models/Reading.js';
import { Device } from '../models/Device.js';
import { broadcast } from './websocket.service.js';
import { LoggerService } from './logger.service.js';
import { computeDeviceHealth } from '../utils/deviceHealth.js';
import { AppError } from '../utils/errors.js';
import type { CreateReadingInput, QueryReadingsInput } from '../schemas/reading.schema.js';

export class TelemetryService {
  /**
   * Ingest a single sensor reading from a registered ESP node.
   */
  static async saveReading(input: CreateReadingInput, callerIp?: string): Promise<IReading> {
    const normalizedDeviceId = input.deviceId.toLowerCase();

    const registeredDevice = await Device.findOne({
      deviceId: normalizedDeviceId,
      isRegistered: true
    });

    if (!registeredDevice) {
      await LoggerService.recordLog({
        level: 'warn',
        category: 'telemetry',
        deviceId: normalizedDeviceId,
        message: `Blocked incoming packet from UNREGISTERED ESP node "${normalizedDeviceId}". Register this device in the dashboard first.`,
        details: { deviceId: normalizedDeviceId, callerIp }
      });

      throw new AppError(
        `ESP device "${normalizedDeviceId}" is not registered. Please register the device with a Company and Greenhouse in the dashboard first.`,
        403
      );
    }

    const reading = new Reading({
      ...input,
      deviceId: normalizedDeviceId,
      companyId: registeredDevice.companyId,
      companyName: registeredDevice.companyName,
      companyLocation: registeredDevice.companyLocation,
      greenhouseId: registeredDevice.greenhouseId,
      plant: registeredDevice.plant
    });
    const savedReading = await reading.save();

    const updateFields: Record<string, unknown> = {
      lastSeen: savedReading.timestamp,
      status: 'online',
      latestReading: {
        temperature: savedReading.temperature,
        humidity: savedReading.humidity,
        soilMoisture: savedReading.soilMoisture,
        light: savedReading.light,
        espTemperature: savedReading.espTemperature,
        wifiSsid: savedReading.wifiSsid,
        timestamp: savedReading.timestamp
      }
    };

    if (savedReading.wifiSsid) {
      updateFields.wifiSsid = savedReading.wifiSsid;
    }

    if (callerIp && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(callerIp)) {
      updateFields.ipAddress = callerIp.replace('::ffff:', '');
    }

    await Device.updateOne({ _id: registeredDevice._id }, { $set: updateFields });

    broadcast('new_reading', {
      ...savedReading.toObject(),
      companyId: registeredDevice.companyId,
      companyName: registeredDevice.companyName,
      companyLocation: registeredDevice.companyLocation,
      greenhouseId: registeredDevice.greenhouseId,
      greenhouseName: registeredDevice.greenhouseName,
      plant: registeredDevice.plant,
      deviceLocation: registeredDevice.location,
      deviceName: registeredDevice.name,
      deviceStatus: 'online'
    });

    await LoggerService.recordLog({
      level: 'success',
      category: 'telemetry',
      deviceId: savedReading.deviceId,
      message: `[${registeredDevice.greenhouseName} (${registeredDevice.plant})] Packet from "${registeredDevice.name}": Temp=${savedReading.temperature}°C, Hum=${savedReading.humidity}%, Soil=${savedReading.soilMoisture}%, Light=${savedReading.light} Lux`,
      details: {
        companyId: registeredDevice.companyId,
        greenhouseId: registeredDevice.greenhouseId,
        plant: registeredDevice.plant,
        temperature: savedReading.temperature,
        humidity: savedReading.humidity,
        soilMoisture: savedReading.soilMoisture,
        light: savedReading.light,
        espTemperature: savedReading.espTemperature
      }
    });

    return savedReading;
  }

  /**
   * Bulk insert multiple readings with strict registration check (atomic pre-validation).
   */
  static async saveBatchReadings(readingsData: CreateReadingInput[]): Promise<{ count: number }> {
    if (readingsData.length === 0) return { count: 0 };

    const distinctIds = Array.from(new Set(readingsData.map((r) => r.deviceId.toLowerCase())));
    const registeredDevices = await Device.find({
      deviceId: { $in: distinctIds },
      isRegistered: true
    }).lean();

    const registeredMap = new Map<string, any>(
      registeredDevices.map((d) => [d.deviceId.toLowerCase(), d])
    );

    const unregisteredIds = distinctIds.filter((deviceId) => !registeredMap.has(deviceId));
    if (unregisteredIds.length > 0) {
      throw new AppError(
        `Batch contains unregistered device IDs: ${unregisteredIds.join(', ')}`,
        403
      );
    }

    const validReadings = readingsData.map((r) => {
      const dev = registeredMap.get(r.deviceId.toLowerCase());
      return {
        ...r,
        deviceId: r.deviceId.toLowerCase(),
        companyId: dev?.companyId,
        companyName: dev?.companyName,
        companyLocation: dev?.companyLocation,
        greenhouseId: dev?.greenhouseId,
        plant: dev?.plant
      };
    });

    const inserted = await Reading.insertMany(validReadings);

    if (inserted.length > 0) {
      const latestByDevice = new Map<string, (typeof inserted)[number]>();
      for (const reading of inserted) {
        const deviceId = reading.deviceId.toLowerCase();
        const previous = latestByDevice.get(deviceId);
        if (!previous || reading.timestamp > previous.timestamp) {
          latestByDevice.set(deviceId, reading);
        }
      }

      await Promise.all(
        Array.from(latestByDevice, async ([deviceId, latest]) => {
          const dev = registeredMap.get(deviceId);
          if (!dev) return;

          await Device.updateOne(
            { _id: dev._id },
            {
              $set: {
                lastSeen: latest.timestamp,
                status: 'online',
                latestReading: {
                  temperature: latest.temperature,
                  humidity: latest.humidity,
                  soilMoisture: latest.soilMoisture,
                  light: latest.light,
                  espTemperature: latest.espTemperature,
                  wifiSsid: latest.wifiSsid,
                  timestamp: latest.timestamp
                }
              }
            }
          );
        })
      );

      const latest = inserted.reduce((prev, curr) =>
        curr.timestamp > prev.timestamp ? curr : prev
      );
      const dev = registeredMap.get(latest.deviceId.toLowerCase());

      broadcast('batch_readings', {
        count: inserted.length,
        latest: {
          ...latest.toObject(),
          companyId: dev?.companyId,
          companyName: dev?.companyName,
          greenhouseId: dev?.greenhouseId,
          plant: dev?.plant,
          deviceName: dev?.name
        }
      });
    }

    return { count: inserted.length };
  }

  /**
   * Query readings with filtering, pagination, and sorting.
   */
  static async getReadings(query: QueryReadingsInput) {
    const {
      deviceId,
      greenhouseId,
      companyId,
      companyLocation,
      startDate,
      endDate,
      page,
      limit,
      sortBy,
      sortOrder
    } = query;

    const filter: Record<string, any> = {};

    if (deviceId) filter.deviceId = deviceId.toLowerCase();
    if (greenhouseId) filter.greenhouseId = greenhouseId.toLowerCase();
    if (companyId) filter.companyId = companyId.toLowerCase();
    if (companyLocation) filter.companyLocation = companyLocation;

    if (startDate || endDate) {
      filter.timestamp = {};
      if (startDate) filter.timestamp.$gte = new Date(startDate);
      if (endDate) filter.timestamp.$lte = new Date(endDate);
    }

    const skip = (page - 1) * limit;
    const sort: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === 'asc' ? 1 : -1
    };

    const [items, total] = await Promise.all([
      Reading.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Reading.countDocuments(filter)
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Get latest reading and attach device status.
   */
  static async getLatestReading(deviceId?: string, greenhouseId?: string) {
    const filter: Record<string, string> = {};
    if (deviceId) filter.deviceId = deviceId.toLowerCase();
    if (greenhouseId) filter.greenhouseId = greenhouseId.toLowerCase();

    const reading = await Reading.findOne(filter).sort({ timestamp: -1 }).lean();
    if (!reading) return null;

    const device = await Device.findOne({ deviceId: reading.deviceId }).lean();
    const health = device ? computeDeviceHealth(device) : null;

    return {
      ...reading,
      deviceLocation: device?.location || 'Zone 1',
      deviceName: device?.name || `Sensor Module ${reading.deviceId.substring(0, 8)}`,
      greenhouseId: device?.greenhouseId || reading.greenhouseId || 'greenhouse-01',
      greenhouseName: device?.greenhouseName || 'Greenhouse 01',
      companyId: device?.companyId || reading.companyId || 'default-company',
      companyName: device?.companyName || reading.companyName || 'Main Facility',
      companyLocation: device?.companyLocation || reading.companyLocation || 'Main Location',
      plant: device?.plant || reading.plant || 'Crops',
      deviceStatus: health?.status || 'unknown',
      isDeviceOnline: health?.isOnline ?? false
    };
  }

  /**
   * Calculate aggregated metrics (min, max, avg) for all sensors.
   */
  static async getStats(deviceId?: string, hours: number = 24, greenhouseId?: string) {
    const sinceDate = new Date(Date.now() - hours * 60 * 60 * 1000);
    const matchFilter: Record<string, any> = { timestamp: { $gte: sinceDate } };

    if (deviceId) {
      matchFilter.deviceId = deviceId.toLowerCase();
    }
    if (greenhouseId) {
      matchFilter.greenhouseId = greenhouseId.toLowerCase();
    }

    const aggregation = await Reading.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: null,
          totalReadings: { $sum: 1 },
          avgTemperature: { $avg: '$temperature' },
          minTemperature: { $min: '$temperature' },
          maxTemperature: { $max: '$temperature' },
          avgHumidity: { $avg: '$humidity' },
          minHumidity: { $min: '$humidity' },
          maxHumidity: { $max: '$humidity' },
          avgSoilMoisture: { $avg: '$soilMoisture' },
          minSoilMoisture: { $min: '$soilMoisture' },
          maxSoilMoisture: { $max: '$soilMoisture' },
          avgLight: { $avg: '$light' },
          avgEspTemperature: { $avg: '$espTemperature' },
          minLight: { $min: '$light' },
          maxLight: { $max: '$light' }
        }
      }
    ]);

    if (!aggregation || aggregation.length === 0) {
      return {
        timeframeHours: hours,
        totalReadings: 0,
        message: 'No sensor data found for the selected time window'
      };
    }

    const stats = aggregation[0];
    delete stats._id;

    const round = (val: number | null) => (val !== null ? Math.round(val * 100) / 100 : null);

    return {
      timeframeHours: hours,
      totalReadings: stats.totalReadings,
      temperature: {
        avg: round(stats.avgTemperature),
        min: stats.minTemperature,
        max: stats.maxTemperature,
        unit: '°C'
      },
      humidity: {
        avg: round(stats.avgHumidity),
        min: stats.minHumidity,
        max: stats.maxHumidity,
        unit: '%'
      },
      soilMoisture: {
        avg: round(stats.avgSoilMoisture),
        min: stats.minSoilMoisture,
        max: stats.maxSoilMoisture,
        unit: '%'
      },
      light: {
        avg: round(stats.avgLight),
        min: stats.minLight,
        max: stats.maxLight,
        unit: 'Lux'
      },
      espTemperature: {
        avg: round(stats.avgEspTemperature),
        unit: '°C'
      }
    };
  }
}
