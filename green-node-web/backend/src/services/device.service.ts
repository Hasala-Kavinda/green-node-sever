import { Reading } from '../models/Reading.js';
import { Device, IDevice } from '../models/Device.js';
import { Greenhouse } from '../models/Greenhouse.js';
import { Company } from '../models/Company.js';
import { Log } from '../models/Log.js';
import { broadcast } from './websocket.service.js';
import { LoggerService } from './logger.service.js';
import { computeDeviceHealth } from '../utils/deviceHealth.js';
import { AppError } from '../utils/errors.js';
import type {
  RegisterDeviceInput,
  UpdateDeviceInput,
  HeartbeatInput
} from '../schemas/reading.schema.js';

export class DeviceService {
  private static readonly actuatorProbeFailures = new Map<string, number>();

  /**
   * Background monitor pass to refresh status of all registered sensor and actuator devices.
   */
  static async refreshDeviceStatuses(): Promise<void> {
    const devices = await Device.find({ isRegistered: true }).lean();
    const registeredDeviceIds = new Set(devices.map((device) => device.deviceId));

    await Promise.all(
      devices.map(async (device) => {
        let status: 'online' | 'warning' | 'offline';
        let lastSeen: Date | undefined;

        if (
          (device.moduleCategory === 'actuator' || device.sensorType === 'actuator') &&
          device.ipAddress
        ) {
          if (computeDeviceHealth(device).isOnline) {
            this.actuatorProbeFailures.delete(device.deviceId);
            status = 'online';
          } else {
            const host =
              device.ipAddress.includes(':') && !device.ipAddress.startsWith('[')
                ? `[${device.ipAddress}]`
                : device.ipAddress;
            let isReachable = false;

            try {
              const response = await fetch(`http://${host}:${device.port || 80}/health`, {
                method: 'GET',
                headers: { Accept: 'application/json, text/plain, */*' },
                signal: AbortSignal.timeout(2500)
              });
              isReachable = response.ok;
            } catch {
              isReachable = false;
            }

            if (isReachable) {
              this.actuatorProbeFailures.delete(device.deviceId);
              status = 'online';
              lastSeen = new Date();
            } else {
              const previousFailures =
                this.actuatorProbeFailures.get(device.deviceId) ??
                (device.status === 'offline' ? 3 : device.status === 'warning' ? 1 : 0);
              const failures = previousFailures + 1;
              this.actuatorProbeFailures.set(device.deviceId, failures);
              status = failures >= 3 ? 'offline' : 'warning';
            }
          }
        } else {
          this.actuatorProbeFailures.delete(device.deviceId);
          status = computeDeviceHealth(device).status;
        }

        if (!lastSeen && device.status === status) return;

        const update: Record<string, unknown> = { status };
        if (lastSeen) update.lastSeen = lastSeen;

        const previous = await Device.findOneAndUpdate(
          { _id: device._id, lastSeen: device.lastSeen },
          { $set: update },
          { new: false }
        )
          .select('status')
          .lean();

        if (previous && previous.status !== status) {
          broadcast('device_status_changed', {
            deviceId: device.deviceId,
            status,
            isOnline: status === 'online',
            lastSeen: (lastSeen ?? device.lastSeen)?.toISOString?.() ?? null
          });
        }
      })
    );

    for (const trackedDeviceId of this.actuatorProbeFailures.keys()) {
      if (!registeredDeviceIds.has(trackedDeviceId)) {
        this.actuatorProbeFailures.delete(trackedDeviceId);
      }
    }
  }

  /**
   * Register a Sensor or Actuator Module under a Greenhouse.
   */
  static async registerDevice(input: RegisterDeviceInput): Promise<IDevice> {
    const deviceId = input.deviceId.toLowerCase();
    const greenhouseId = input.greenhouseId?.toLowerCase().trim() || 'greenhouse-01';

    let greenhouse = await Greenhouse.findOne({ greenhouseId });
    if (!greenhouse) {
      const totalGreenhouses = await Greenhouse.countDocuments();
      if (totalGreenhouses === 0) {
        const company = await Company.findOneAndUpdate(
          { companyId: 'comp-ceylon-agro' },
          { $setOnInsert: { name: 'Ceylon Agri Corp', location: 'Colombo Agri Facility' } },
          { upsert: true, new: true }
        );
        greenhouse = await Greenhouse.create({
          greenhouseId,
          companyId: company.companyId,
          companyName: company.name,
          companyLocation: company.location,
          name: 'Greenhouse 01',
          plant: 'Heirloom Tomatoes',
          assignedDeviceIds: [deviceId]
        });
      } else if (greenhouseId === 'greenhouse-01') {
        greenhouse = await Greenhouse.findOne();
      } else {
        throw new AppError(
          `Greenhouse "${greenhouseId}" not found. Select an existing greenhouse first.`,
          404
        );
      }
    }

    if (!greenhouse) {
      throw new AppError('No registered greenhouse available.', 404);
    }

    await Greenhouse.updateMany(
      { greenhouseId: { $ne: greenhouse.greenhouseId }, assignedDeviceIds: deviceId },
      { $pull: { assignedDeviceIds: deviceId } }
    );

    if (!greenhouse.assignedDeviceIds.includes(deviceId)) {
      greenhouse.assignedDeviceIds.push(deviceId);
      await greenhouse.save();
    }

    const moduleCategory =
      input.moduleCategory || (input.sensorType === 'actuator' ? 'actuator' : 'sensor');
    const defaultLabel = moduleCategory === 'actuator' ? 'Actuator' : 'Sensor Module';

    const updateData: Record<string, unknown> = {
      deviceId,
      name: input.name?.trim() || `${defaultLabel} ${deviceId.substring(0, 8)}`,
      companyId: greenhouse.companyId,
      companyName: greenhouse.companyName,
      companyLocation: greenhouse.companyLocation,
      greenhouseId: greenhouse.greenhouseId,
      greenhouseName: greenhouse.name,
      plant: greenhouse.plant,
      moduleCategory,
      sensorType: input.sensorType || (moduleCategory === 'actuator' ? 'actuator' : 'fc28'),
      location: input.location?.trim() || 'Zone 1',
      isRegistered: true,
      port: input.port || 80,
      heartbeatTimeoutSeconds: input.heartbeatTimeoutSeconds || 60
    };

    if (input.actuatorType) {
      updateData.actuatorType = input.actuatorType.trim();
    } else if (moduleCategory === 'actuator') {
      updateData.actuatorType = 'fan';
    }

    if (input.subNodeId) {
      updateData.subNodeId = input.subNodeId.trim();
    }

    if (input.ipAddress) {
      updateData.ipAddress = input.ipAddress;
    }

    const device = await Device.findOneAndUpdate(
      { deviceId },
      { $set: updateData },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await LoggerService.recordLog({
      level: 'success',
      category: 'device',
      deviceId: device.deviceId,
      message: `${defaultLabel} "${device.name}" registered to [${device.greenhouseName} - ${device.plant}] at "${device.companyLocation}"`,
      details: {
        deviceId: device.deviceId,
        name: device.name,
        moduleCategory,
        actuatorType: device.actuatorType,
        subNodeId: device.subNodeId,
        greenhouseId: device.greenhouseId,
        companyName: device.companyName,
        plant: device.plant
      }
    });

    broadcast('device_registered', {
      deviceId: device.deviceId,
      name: device.name,
      moduleCategory,
      actuatorType: device.actuatorType,
      subNodeId: device.subNodeId,
      companyId: device.companyId,
      companyName: device.companyName,
      companyLocation: device.companyLocation,
      greenhouseId: device.greenhouseId,
      greenhouseName: device.greenhouseName,
      plant: device.plant
    });

    return device;
  }

  /**
   * Update existing device metadata.
   */
  static async updateDevice(deviceId: string, input: UpdateDeviceInput): Promise<IDevice | null> {
    const normalizedDeviceId = deviceId.toLowerCase();
    const updateFields: Record<string, unknown> = { ...input };

    if (input.greenhouseId) {
      const targetGhId = input.greenhouseId.toLowerCase();
      const greenhouse = await Greenhouse.findOne({ greenhouseId: targetGhId });
      if (!greenhouse) {
        throw new AppError(`Greenhouse "${input.greenhouseId}" not found.`, 404);
      }
      updateFields.greenhouseId = greenhouse.greenhouseId;
      updateFields.greenhouseName = greenhouse.name;
      updateFields.companyId = greenhouse.companyId;
      updateFields.companyName = greenhouse.companyName;
      updateFields.companyLocation = greenhouse.companyLocation;
      updateFields.plant = greenhouse.plant;
    }

    const updated = await Device.findOneAndUpdate(
      { deviceId: normalizedDeviceId },
      { $set: updateFields },
      { new: true }
    );

    if (updated && typeof updateFields.greenhouseId === 'string') {
      const targetGh = updateFields.greenhouseId;
      await Greenhouse.updateMany(
        { greenhouseId: { $ne: targetGh }, assignedDeviceIds: normalizedDeviceId },
        { $pull: { assignedDeviceIds: normalizedDeviceId } }
      );
      await Greenhouse.updateOne(
        { greenhouseId: targetGh },
        { $addToSet: { assignedDeviceIds: normalizedDeviceId } }
      );
    }

    if (updated) {
      broadcast('device_updated', updated.toObject());
    }

    return updated;
  }

  /**
   * List registered devices.
   */
  static async getDevices(greenhouseId?: string, companyId?: string) {
    const filter: Record<string, unknown> = { isRegistered: true };
    if (greenhouseId) filter.greenhouseId = greenhouseId.toLowerCase();
    if (companyId) filter.companyId = companyId.toLowerCase();

    const devices = await Device.find(filter).sort({ lastSeen: -1 }).lean();
    return Promise.all(
      devices.map(async (device: any) => {
        let latestReading = device.latestReading;
        if (!latestReading) {
          const lastR = await Reading.findOne({ deviceId: device.deviceId.toLowerCase() })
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
            Device.updateOne({ _id: device._id }, { $set: { latestReading } }).exec();
          }
        }
        const health = computeDeviceHealth(device);
        return {
          ...device,
          latestReading,
          status: health.status,
          isOnline: health.isOnline,
          secondsSinceLastSeen: health.secondsSinceLastSeen
        };
      })
    );
  }

  /**
   * Delete / unregister a device.
   */
  static async deleteDevice(deviceId: string) {
    const normalizedDeviceId = deviceId.toLowerCase();
    const dev = await Device.findOneAndDelete({ deviceId: normalizedDeviceId });
    if (dev) {
      await Greenhouse.updateMany(
        { assignedDeviceIds: normalizedDeviceId },
        { $pull: { assignedDeviceIds: normalizedDeviceId } }
      );
      broadcast('device_deleted', {
        deviceId: dev.deviceId,
        greenhouseId: dev.greenhouseId
      });
    }
    return dev;
  }

  /**
   * Get single device by UUID with health.
   */
  static async getDeviceById(deviceId: string) {
    const device = await Device.findOne({ deviceId: deviceId.toLowerCase() }).lean();
    if (!device) return null;

    const health = computeDeviceHealth(device);
    return {
      ...device,
      status: health.status,
      isOnline: health.isOnline,
      secondsSinceLastSeen: health.secondsSinceLastSeen
    };
  }

  /**
   * Record a ping/heartbeat sent from the ESP node.
   */
  static async recordHeartbeat(
    deviceId: string,
    input: HeartbeatInput,
    callerIp?: string
  ): Promise<IDevice> {
    const normalizedDeviceId = deviceId.toLowerCase();

    const registeredDevice = await Device.findOne({
      deviceId: normalizedDeviceId,
      isRegistered: true
    });

    if (!registeredDevice) {
      throw new AppError(
        `Heartbeat rejected: Device "${normalizedDeviceId}" is not registered.`,
        403
      );
    }

    this.actuatorProbeFailures.delete(normalizedDeviceId);

    const now = new Date();
    const updateFields: Record<string, unknown> = {
      lastSeen: now,
      status: 'online'
    };

    if (input.ipAddress) {
      updateFields.ipAddress = input.ipAddress;
    } else if (callerIp && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(callerIp)) {
      updateFields.ipAddress = callerIp.replace('::ffff:', '');
    }

    if (input.port) updateFields.port = input.port;
    if (input.rssi !== undefined) updateFields.rssi = input.rssi;

    const updatedDevice = await Device.findOneAndUpdate(
      { _id: registeredDevice._id },
      { $set: updateFields },
      { returnDocument: 'after' }
    );
    if (!updatedDevice) {
      throw new AppError(
        `Heartbeat rejected: Device "${normalizedDeviceId}" no longer exists.`,
        404
      );
    }

    broadcast('device_heartbeat', {
      deviceId: updatedDevice.deviceId,
      name: updatedDevice.name,
      companyId: updatedDevice.companyId,
      companyName: updatedDevice.companyName,
      companyLocation: updatedDevice.companyLocation,
      greenhouseId: updatedDevice.greenhouseId,
      greenhouseName: updatedDevice.greenhouseName,
      plant: updatedDevice.plant,
      status: 'online',
      lastSeen: updatedDevice.lastSeen?.toISOString(),
      ipAddress: updatedDevice.ipAddress,
      rssi: input.rssi
    });

    return updatedDevice;
  }

  /**
   * Check whether an ESP node is currently ON (alive) or OFF.
   */
  static async getDeviceHealth(deviceId: string) {
    const device = await Device.findOne({ deviceId: deviceId.toLowerCase() }).lean();
    if (!device) {
      return null;
    }

    const health = computeDeviceHealth(device);

    return {
      deviceId: device.deviceId,
      name: device.name,
      companyId: device.companyId,
      companyName: device.companyName,
      companyLocation: device.companyLocation,
      greenhouseId: device.greenhouseId,
      greenhouseName: device.greenhouseName,
      plant: device.plant,
      location: device.location,
      isOnline: health.isOnline,
      status: health.status,
      lastSeen: device.lastSeen,
      secondsSinceLastSeen: health.secondsSinceLastSeen,
      timeoutThresholdSeconds: device.heartbeatTimeoutSeconds || 60,
      ipAddress: device.ipAddress || null,
      port: device.port || 80,
      rssi: device.rssi || null,
      latestReading: device.latestReading || null
    };
  }

  /**
   * Active Probe / Ping: Backend actively sends an HTTP GET to the ESP node's /health route.
   */
  static async pingEspNode(deviceId: string, timeoutMs: number = 2500) {
    const device = await Device.findOne({ deviceId: deviceId.toLowerCase() }).lean();
    if (!device) {
      return { found: false, error: 'Device not found in database' };
    }

    if (!device.ipAddress) {
      return {
        found: true,
        isReachable: false,
        deviceId: device.deviceId,
        error:
          'Device IP address is not registered. Have the ESP send a heartbeat or update its ipAddress via PUT /api/devices/:deviceId.'
      };
    }

    const host =
      device.ipAddress.includes(':') && !device.ipAddress.startsWith('[')
        ? `[${device.ipAddress}]`
        : device.ipAddress;
    const targetUrl = `http://${host}:${device.port || 80}/health`;
    const startTime = Date.now();

    try {
      const response = await fetch(targetUrl, {
        method: 'GET',
        headers: { Accept: 'application/json, text/plain, */*' },
        signal: AbortSignal.timeout(timeoutMs)
      });

      const latencyMs = Date.now() - startTime;
      let espResponseData: unknown = null;
      try {
        espResponseData = await response.json();
      } catch {
        espResponseData = await response.text();
      }

      const isOk = response.status >= 200 && response.status < 300;

      if (isOk) {
        this.actuatorProbeFailures.delete(device.deviceId);
        await Device.updateOne(
          { deviceId: device.deviceId },
          { $set: { lastSeen: new Date(), status: 'online' } }
        );

        if (device.status !== 'online') {
          broadcast('device_status_changed', {
            deviceId: device.deviceId,
            status: 'online',
            isOnline: true,
            lastSeen: new Date().toISOString()
          });
        }

        broadcast('device_ping_success', {
          deviceId: device.deviceId,
          latencyMs,
          timestamp: new Date().toISOString()
        });
      }

      await LoggerService.recordLog({
        level: isOk ? 'success' : 'warn',
        category: 'health',
        deviceId: device.deviceId,
        message: isOk
          ? `ESP health probe SUCCESS at ${targetUrl} (Latency: ${latencyMs}ms)`
          : `ESP health probe returned HTTP ${response.status} at ${targetUrl}`,
        details: { targetUrl, latencyMs, statusCode: response.status }
      });

      return {
        found: true,
        isReachable: isOk,
        status: isOk ? 'online' : 'error',
        statusCode: response.status,
        targetUrl,
        latencyMs,
        espResponse: espResponseData
      };
    } catch (err: any) {
      const latencyMs = Date.now() - startTime;
      const isTimeout = err?.name === 'TimeoutError' || err?.message?.includes('timeout');

      await Device.updateOne(
        { deviceId: device.deviceId },
        { $set: { status: 'offline' } }
      );

      if (device.status !== 'offline') {
        broadcast('device_status_changed', {
          deviceId: device.deviceId,
          status: 'offline',
          isOnline: false,
          lastSeen: device.lastSeen
        });
      }

      return {
        found: true,
        isReachable: false,
        status: 'offline',
        targetUrl,
        latencyMs,
        error: isTimeout
          ? `Connection timed out after ${timeoutMs}ms. ESP is powered OFF or disconnected from WiFi.`
          : `Connection failed: ${err?.message || 'Unknown error'}`
      };
    }
  }

  /**
   * Reset the entire database and install Company, Greenhouse (with plant), and first registered node.
   */
  static async resetDatabase(firstNode?: {
    deviceId?: string;
    name?: string;
    companyName?: string;
    companyLocation?: string;
    greenhouseName?: string;
    plant?: string;
    location?: string;
    ipAddress?: string;
  }) {
    await Reading.deleteMany({});
    await Device.deleteMany({});
    await Greenhouse.deleteMany({});
    await Company.deleteMany({});
    await Log.deleteMany({});

    const companyId = 'comp-ceylon-agro';
    const companyName = firstNode?.companyName || 'Ceylon Agri Corp';
    const companyLocation = firstNode?.companyLocation || 'Colombo Agri Facility';

    const greenhouseId = 'greenhouse-01';
    const greenhouseName = firstNode?.greenhouseName || 'Greenhouse 01 - Hydroponics';
    const plant = firstNode?.plant || 'Heirloom Tomatoes';

    const initialId = firstNode?.deviceId?.toLowerCase() || 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
    const initialName = firstNode?.name || 'Canopy & Soil Module 01';
    const initialLocation = firstNode?.location || 'Zone 1 - Main Bed';

    const company = await Company.create({
      companyId,
      name: companyName,
      location: companyLocation,
      description: 'Primary corporate agriculture production facility'
    });

    const greenhouse = await Greenhouse.create({
      greenhouseId,
      name: greenhouseName,
      companyId,
      companyName,
      companyLocation,
      plant,
      description: `Commercial greenhouse dedicated to ${plant}`,
      assignedDeviceIds: [initialId]
    });

    const firstDevice = await Device.create({
      deviceId: initialId,
      name: initialName,
      companyId,
      companyName,
      companyLocation,
      greenhouseId,
      greenhouseName,
      plant,
      location: initialLocation,
      sensorType: 'fc28',
      isRegistered: true,
      ipAddress: firstNode?.ipAddress,
      port: 80,
      heartbeatTimeoutSeconds: 60,
      status: 'online',
      lastSeen: new Date()
    });

    await LoggerService.recordLog({
      level: 'warn',
      category: 'system',
      deviceId: initialId,
      message: `Database reset performed. Installed Company "${companyName}", Greenhouse "${greenhouseName}" (Crop: ${plant}), and registered Sensor Module "${initialName}" (${initialId})`,
      details: { companyId, greenhouseId, plant, firstDeviceId: initialId }
    });

    broadcast('database_reset', {
      message: 'Database reset successfully',
      company,
      greenhouse,
      firstDevice
    });

    return {
      message: 'Database reset successfully. Registered Company, Greenhouse, and Sensor Module installed.',
      company,
      greenhouse,
      firstDevice
    };
  }
}
