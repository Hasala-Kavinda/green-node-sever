import type { Request, Response } from 'express';
import { LoggerService } from '../services/logger.service.js';
import { asyncHandler } from '../utils/errors.js';

export const getLogs = asyncHandler(async (req: Request, res: Response) => {
  const result = await LoggerService.getLogs({
    deviceId: req.query.deviceId as string | undefined,
    level: req.query.level as string | undefined,
    category: req.query.category as string | undefined,
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 50,
    page: req.query.page ? parseInt(req.query.page as string, 10) : 1
  });
  res.json({
    success: true,
    ...result
  });
});

export const clearLogs = asyncHandler(async (_req: Request, res: Response) => {
  await LoggerService.clearLogs();
  res.json({ success: true, message: 'All system logs cleared' });
});
