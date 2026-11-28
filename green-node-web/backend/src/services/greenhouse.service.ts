import { Company } from '../models/Company.js';
import { Device } from '../models/Device.js';
import { Greenhouse, IGreenhouse } from '../models/Greenhouse.js';
import { Reading } from '../models/Reading.js';
import { broadcast } from './websocket.service.js';
import { LoggerService } from './logger.service.js';
import { computeDeviceHealth } from '../utils/deviceHealth.js';
import { AppError } from '../utils/errors.js';
import type { CreateGreenhouseInput } from '../schemas/reading.schema.js';

export class GreenhouseService {
  /**
   * Register a new Greenhouse under an existing Registered Company.
   */
  static async createGreenhouse(input: CreateGreenhouseInput): Promise<IGreenhouse> {
    const greenhouseId = input.greenhouseId.toLowerCase();
    const companyId = input.companyId.toLowerCase();

    const company = await Company.findOne({ companyId });
    if (!company) {
      throw new AppError(
        `Cannot register greenhouse: Company "${companyId}" is not registered. Please register the company first.`,
        404
      );
    }

    const existing = await Greenhouse.findOne({ greenhouseId });
    if (existing) {
      throw new AppError(`Greenhouse with ID "${greenhouseId}" already exists.`, 409);
    }

    const greenhouse = await Greenhouse.create({
      greenhouseId,
      name: input.name.trim(),
      companyId: company.companyId,
      companyName: company.name,
      companyLocation: company.location,
      plant: input.plant.trim(),
      description: input.description?.trim(),
      assignedDeviceIds: input.assignedDeviceIds || []
    });

    await LoggerService.recordLog({
      level: 'success',
      category: 'system',
      message: `Created Greenhouse "${greenhouse.name}" (Crop: ${greenhouse.plant}) under Company "${company.name}" (${company.location})`,
      details: { greenhouseId: greenhouse.greenhouseId, companyId: company.companyId, plant: greenhouse.plant }
    });

    broadcast('greenhouse_created', greenhouse);

    return greenhouse;
  }

  /**
   * List all Greenhouses (optionally filtered by companyId).
   */
  static async getGreenhouses(companyId?: string) {
    const filter: Record<string, string> = {};
    if (companyId) filter.companyId = companyId.toLowerCase();

    const greenhouses = await Greenhouse.find(filter).sort({ name: 1 }).lean();

    return Promise.all(
      greenhouses.map(async (gh) => {
        const devices = await Device.find({
          deviceId: { $in: gh.assignedDeviceIds },
          isRegistered: true
        }).lean();

        let onlineCount = 0;
        const deviceSummaries = devices.map((d) => {
          const health = computeDeviceHealth(d);
          if (health.isOnline) onlineCount++;
          return {
            deviceId: d.deviceId,
            name: d.name,
            greenhouseId: d.greenhouseId,
            moduleCategory: d.moduleCategory,
            sensorType: d.sensorType,
            actuatorType: d.actuatorType,
            subNodeId: d.subNodeId,
            status: health.status,
            isOnline: health.isOnline,
            latestReading: d.latestReading
          };
        });

        return {
          ...gh,
          totalDevices: devices.length,
          onlineDevices: onlineCount,
          devices: deviceSummaries
        };
      })
    );
  }

  /**
   * Get single greenhouse by ID with detailed status of all assigned ESPs and plant info.
   */
  static async getGreenhouseOverview(greenhouseId: string) {
    const greenhouse = await Greenhouse.findOne({ greenhouseId: greenhouseId.toLowerCase() }).lean();
    if (!greenhouse) return null;

    const devices = await Device.find({
      $or: [
        { deviceId: { $in: greenhouse.assignedDeviceIds } },
        { greenhouseId: greenhouseId.toLowerCase() }
      ],
      isRegistered: true
    }).lean();

    let onlineCount = 0;
    const deviceDetails = await Promise.all(
      devices.map(async (d: any) => {
        let latestReading = d.latestReading;
        if (!latestReading) {
          const lastR = await Reading.findOne({ deviceId: d.deviceId.toLowerCase() })
            .sort({ timestamp: -1 })
            .lean();
          if (lastR) {
            latestReading = {
              temperature: lastR.temperature,
              humidity: lastR.humidity,
              soilMoisture: lastR.soilMoisture,
              light: lastR.light,
              espTemperature: lastR.espTemperature,
              wifiSsid: lastR.wifiSsid,
              timestamp: lastR.timestamp
            };
            Device.updateOne({ _id: d._id }, { $set: { latestReading } }).exec();
          }
        }
        const health = computeDeviceHealth(d);
        if (health.isOnline) onlineCount++;
        return {
          ...d,
          latestReading,
          status: health.status,
          isOnline: health.isOnline,
          secondsSinceLastSeen: health.secondsSinceLastSeen
        };
      })
    );

    let totalTemp = 0, countTemp = 0;
    let totalHum = 0, countHum = 0;
    let totalSoil = 0, countSoil = 0;
    let totalLight = 0, countLight = 0;

    for (const d of deviceDetails) {
      if (!d.latestReading) continue;
      if (typeof d.latestReading.temperature === 'number') {
        totalTemp += d.latestReading.temperature;
        countTemp++;
      }
      if (typeof d.latestReading.humidity === 'number') {
        totalHum += d.latestReading.humidity;
        countHum++;
      }
      if (typeof d.latestReading.soilMoisture === 'number') {
        totalSoil += d.latestReading.soilMoisture;
        countSoil++;
      }
      if (typeof d.latestReading.light === 'number') {
        totalLight += d.latestReading.light;
        countLight++;
      }
    }

    const round = (val: number) => Math.round(val * 10) / 10;

    return {
      greenhouseId: greenhouse.greenhouseId,
      name: greenhouse.name,
      companyId: greenhouse.companyId,
      companyName: greenhouse.companyName,
      companyLocation: greenhouse.companyLocation,
      plant: greenhouse.plant,
      description: greenhouse.description,
      totalDevices: devices.length,
      onlineDevices: onlineCount,
      summary: {
        avgTemperature: countTemp > 0 ? round(totalTemp / countTemp) : null,
        avgHumidity: countHum > 0 ? round(totalHum / countHum) : null,
        avgSoilMoisture: countSoil > 0 ? round(totalSoil / countSoil) : null,
        avgLight: countLight > 0 ? round(totalLight / countLight) : null
      },
      devices: deviceDetails
    };
  }

  /**
   * Assign an existing ESP UUID to a Greenhouse.
   */
  static async assignDeviceToGreenhouse(greenhouseId: string, deviceId: string) {
    const normalizedDeviceId = deviceId.toLowerCase();
    const normalizedGhId = greenhouseId.toLowerCase();

    const greenhouse = await Greenhouse.findOne({ greenhouseId: normalizedGhId });
    if (!greenhouse) {
      throw new AppError(`Greenhouse "${greenhouseId}" not found`, 404);
    }

    const device = await Device.findOne({ deviceId: normalizedDeviceId });
    if (!device) {
      throw new AppError(`Device "${deviceId}" not found. Register it first.`, 404);
    }

    device.greenhouseId = normalizedGhId;
    device.greenhouseName = greenhouse.name;
    device.companyId = greenhouse.companyId;
    device.companyName = greenhouse.companyName;
    device.companyLocation = greenhouse.companyLocation;
    device.plant = greenhouse.plant;
    await device.save();

    await Greenhouse.updateMany(
      { greenhouseId: { $ne: normalizedGhId }, assignedDeviceIds: normalizedDeviceId },
      { $pull: { assignedDeviceIds: normalizedDeviceId } }
    );

    if (!greenhouse.assignedDeviceIds.includes(normalizedDeviceId)) {
      greenhouse.assignedDeviceIds.push(normalizedDeviceId);
      await greenhouse.save();
    }

    await LoggerService.recordLog({
      level: 'info',
      category: 'device',
      deviceId: normalizedDeviceId,
      message: `Assigned Sensor Module "${device.name}" (${normalizedDeviceId}) to Greenhouse "${greenhouse.name}" (${greenhouse.plant})`,
      details: { greenhouseId: normalizedGhId, deviceId: normalizedDeviceId }
    });

    broadcast('device_updated', device.toObject());

    return { greenhouse, device };
  }
}
