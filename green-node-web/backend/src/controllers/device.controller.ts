import type { Request, Response } from 'express';
import { DeviceService } from '../services/device.service.js';
import {
  heartbeatSchema,
  pingDeviceQuerySchema,
  registerDeviceSchema,
  updateDeviceSchema
} from '../schemas/reading.schema.js';
import { AppError, asyncHandler, getRouteParam } from '../utils/errors.js';

export const registerDevice = asyncHandler(async (req: Request, res: Response) => {
  const validatedData = registerDeviceSchema.parse(req.body);
  const device = await DeviceService.registerDevice(validatedData);
  res.status(201).json({
    success: true,
    message: 'Sensor Module registered and linked to Greenhouse & Company',
    data: device
  });
});

export const updateDevice = asyncHandler(async (req: Request, res: Response) => {
  const deviceId = getRouteParam(req.params.deviceId);
  if (!deviceId) {
    throw new AppError('deviceId parameter is required', 400);
  }
  const validatedData = updateDeviceSchema.parse(req.body);
  const updated = await DeviceService.updateDevice(deviceId, validatedData);
  if (!updated) {
    throw new AppError('Device not found', 404);
  }
  res.json({
    success: true,
    message: 'Device updated successfully',
    data: updated
  });
});

export const getDevices = asyncHandler(async (req: Request, res: Response) => {
  const greenhouseId = req.query.greenhouseId as string | undefined;
  const companyId = req.query.companyId as string | undefined;
  const devices = await DeviceService.getDevices(greenhouseId, companyId);
  res.json({
    success: true,
    count: devices.length,
    data: devices
  });
});

export const getDeviceById = asyncHandler(async (req: Request, res: Response) => {
  const deviceId = getRouteParam(req.params.deviceId);
  if (!deviceId) {
    throw new AppError('deviceId parameter is required', 400);
  }
  const device = await DeviceService.getDeviceById(deviceId);
  if (!device) {
    throw new AppError('Device not found', 404);
  }
  res.json({ success: true, data: device });
});

export const deleteDevice = asyncHandler(async (req: Request, res: Response) => {
  const deviceId = getRouteParam(req.params.deviceId);
  if (!deviceId) {
    throw new AppError('deviceId parameter is required', 400);
  }
  const deleted = await DeviceService.deleteDevice(deviceId);
  if (!deleted) {
    throw new AppError('Device not found', 404);
  }
  res.json({
    success: true,
    message: `Sensor Module "${deleted.name}" (${deleted.deviceId}) unregistered successfully`
  });
});

export const recordHeartbeat = asyncHandler(async (req: Request, res: Response) => {
  const deviceId = getRouteParam(req.params.deviceId) || req.body?.deviceId;
  if (!deviceId) {
    throw new AppError('deviceId is required', 400);
  }
  const validatedData = heartbeatSchema.parse(req.body || {});
  const callerIp = (req.headers['x-forwarded-for'] as string) || req.ip;
  const device = await DeviceService.recordHeartbeat(deviceId, validatedData, callerIp);
  res.json({
    success: true,
    message: 'Heartbeat recorded',
    data: {
      deviceId: device.deviceId,
      status: 'online',
      lastSeen: device.lastSeen
    }
  });
});

export const getDeviceHealth = asyncHandler(async (req: Request, res: Response) => {
  const deviceId = getRouteParam(req.params.deviceId);
  if (!deviceId) {
    throw new AppError('deviceId parameter is required', 400);
  }
  const health = await DeviceService.getDeviceHealth(deviceId);
  if (!health) {
    throw new AppError('Device not found', 404);
  }
  res.json({ success: true, data: health });
});

export const pingDevice = asyncHandler(async (req: Request, res: Response) => {
  const deviceId = getRouteParam(req.params.deviceId);
  if (!deviceId) {
    throw new AppError('deviceId parameter is required', 400);
  }
  const { timeout: timeoutMs } = pingDeviceQuerySchema.parse(req.query);
  const probeResult = await DeviceService.pingEspNode(deviceId, timeoutMs);

  if (!probeResult.found) {
    throw new AppError(probeResult.error || 'Device not found', 404);
  }
  res.json({ success: true, data: probeResult });
});

export const resetDatabase = asyncHandler(async (req: Request, res: Response) => {
  const result = await DeviceService.resetDatabase(req.body);
  res.json({ success: true, ...result });
});
