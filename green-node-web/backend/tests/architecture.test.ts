import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { z } from 'zod';
import { AppError, asyncHandler, errorMiddleware, getRouteParam } from '../src/utils/errors.js';
import readingRoutes from '../src/routes/reading.routes.js';

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api', readingRoutes);

  app.get(
    '/test/app-error',
    asyncHandler(async () => {
      throw new AppError('Custom conflict error', 409, { field: 'companyId' });
    })
  );

  app.post(
    '/test/zod-error',
    asyncHandler(async (req) => {
      z.object({ count: z.number().int().positive() }).parse(req.body);
    })
  );

  app.use(errorMiddleware);
  return app;
}

async function withServer(
  app: express.Express,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const server = await new Promise<ReturnType<express.Express['listen']>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('asyncHandler + errorMiddleware returns structured AppError status and details', async () => {
  const app = createTestApp();
  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/test/app-error`);
    const body = await res.json();
    assert.equal(res.status, 409);
    assert.equal(body.success, false);
    assert.equal(body.error, 'Custom conflict error');
    assert.deepEqual(body.details, { field: 'companyId' });
  });
});

test('asyncHandler + errorMiddleware maps ZodError to 400 Validation failed', async () => {
  const app = createTestApp();
  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/test/zod-error`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count: -5 })
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.equal(body.error, 'Validation failed');
    assert.ok(Array.isArray(body.details));
  });
});

test('getRouteParam normalizes string and string[] params safely', () => {
  assert.equal(getRouteParam('dev-1'), 'dev-1');
  assert.equal(getRouteParam(['dev-1', 'dev-2']), 'dev-1');
  assert.equal(getRouteParam(undefined), undefined);
});
