import type { Request, Response } from 'express';
import { GreenhouseService } from '../services/greenhouse.service.js';
import {
  assignDeviceToGreenhouseSchema,
  createGreenhouseSchema
} from '../schemas/reading.schema.js';
import { AppError, asyncHandler, getRouteParam } from '../utils/errors.js';

export const createGreenhouse = asyncHandler(async (req: Request, res: Response) => {
  const validatedData = createGreenhouseSchema.parse(req.body);
  const greenhouse = await GreenhouseService.createGreenhouse(validatedData);
  res.status(201).json({
    success: true,
    message: `Greenhouse "${greenhouse.name}" (Plant: ${greenhouse.plant}) registered successfully`,
    data: greenhouse
  });
});

export const getGreenhouses = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.query.companyId as string | undefined;
  const greenhouses = await GreenhouseService.getGreenhouses(companyId);
  res.json({
    success: true,
    count: greenhouses.length,
    data: greenhouses
  });
});

export const getGreenhouseOverview = asyncHandler(async (req: Request, res: Response) => {
  const greenhouseId = getRouteParam(req.params.greenhouseId);
  if (!greenhouseId) {
    throw new AppError('greenhouseId parameter is required', 400);
  }
  const overview = await GreenhouseService.getGreenhouseOverview(greenhouseId);
  if (!overview) {
    throw new AppError('Greenhouse not found', 404);
  }
  res.json({ success: true, data: overview });
});

export const assignDeviceToGreenhouse = asyncHandler(async (req: Request, res: Response) => {
  const greenhouseId = getRouteParam(req.params.greenhouseId);
  if (!greenhouseId) {
    throw new AppError('greenhouseId parameter is required', 400);
  }
  const { deviceId } = assignDeviceToGreenhouseSchema.parse(req.body);
  const result = await GreenhouseService.assignDeviceToGreenhouse(greenhouseId, deviceId);
  res.json({
    success: true,
    message: `Device "${result.device.name}" assigned to Greenhouse "${result.greenhouse.name}"`,
    data: result
  });
});
