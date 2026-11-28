import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

/**
 * Operational application error with explicit HTTP status code.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 500, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * Wraps an async Express route handler and forwards rejections to Express error middleware.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Normalizes param values that Express types as string | string[].
 */
export function getRouteParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

/**
 * Centralized Express error middleware handling Zod validation, AppError, and unexpected errors.
 */
export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: err.issues
    });
    return;
  }

  if (err instanceof AppError) {
    const body: Record<string, unknown> = {
      success: false,
      error: err.message
    };
    if (err.details !== undefined) {
      body.details = err.details;
    }
    res.status(err.statusCode).json(body);
    return;
  }

  const candidate = err as { statusCode?: number; message?: string; name?: string; errors?: unknown };
  if (candidate?.name === 'ZodError') {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: candidate.errors
    });
    return;
  }

  const statusCode = typeof candidate?.statusCode === 'number' ? candidate.statusCode : 500;
  if (statusCode >= 500) {
    console.error('Unhandled Application Error:', err);
  }
  res.status(statusCode).json({
    success: false,
    error: candidate?.message || 'Internal Server Error'
  });
}
