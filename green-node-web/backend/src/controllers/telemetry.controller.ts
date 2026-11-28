import type { Request, Response } from 'express';
import { TelemetryService } from '../services/telemetry.service.js';
import {
  batchReadingsSchema,
  createReadingSchema,
  queryReadingsSchema
} from '../schemas/reading.schema.js';
import { asyncHandler, getRouteParam } from '../utils/errors.js';

export const createReading = asyncHandler(async (req: Request, res: Response) => {
  const paramDeviceId = getRouteParam(req.params.deviceId);
  const rawPayload = {
    ...(typeof req.body === 'object' && req.body !== null ? req.body : {}),
    deviceId: paramDeviceId || req.body?.deviceId
  };

  const validatedData = createReadingSchema.parse(rawPayload);
  const clientIp = (req.headers['x-forwarded-for'] as string) || req.ip;
  const reading = await TelemetryService.saveReading(validatedData, clientIp);

  res.status(201).json({
    success: true,
    message: 'Sensor reading recorded successfully',
    data: reading
  });
});

export const createBatchReadings = asyncHandler(async (req: Request, res: Response) => {
  const validatedData = batchReadingsSchema.parse(req.body);
  const result = await TelemetryService.saveBatchReadings(validatedData.readings);

  res.status(201).json({
    success: true,
    message: `Successfully ingested ${result.count} sensor readings`,
    count: result.count
  });
});

export const getReadings = asyncHandler(async (req: Request, res: Response) => {
  const validatedQuery = queryReadingsSchema.parse(req.query);
  const result = await TelemetryService.getReadings(validatedQuery);
  res.json({ success: true, ...result });
});

export const getLatestReading = asyncHandler(async (req: Request, res: Response) => {
  const deviceId = req.query.deviceId as string | undefined;
  const greenhouseId = req.query.greenhouseId as string | undefined;
  const latest = await TelemetryService.getLatestReading(deviceId, greenhouseId);

  if (!latest) {
    res.status(404).json({ success: false, error: 'No sensor readings found' });
    return;
  }
  res.json({ success: true, data: latest });
});

export const getStats = asyncHandler(async (req: Request, res: Response) => {
  const deviceId = req.query.deviceId as string | undefined;
  const greenhouseId = req.query.greenhouseId as string | undefined;
  const hours = req.query.hours ? parseInt(req.query.hours as string, 10) : 24;
  const stats = await TelemetryService.getStats(deviceId, hours, greenhouseId);
  res.json({ success: true, data: stats });
});
