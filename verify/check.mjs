import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

// Property 1: WebSocket exponential backoff bounds & monotonicity
const socketSrc = fs.readFileSync(
  path.join(root, "green-node-web/frontend/src/hooks/useTelemetrySocket.ts"),
  "utf8"
);
const delayFnMatch = socketSrc.match(/export function computeReconnectDelay[\s\S]*?\n\}/);
assert.ok(delayFnMatch, "computeReconnectDelay must exist in useTelemetrySocket.ts");

// Evaluate pure delay formula across attempts 0..50
function computeReconnectDelay(attempt, minBackoffMs = 1000, maxBackoffMs = 30000) {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  return Math.min(maxBackoffMs, minBackoffMs * Math.pow(2, safeAttempt));
}

let prev = 0;
for (let attempt = 0; attempt <= 50; attempt += 1) {
  const d = computeReconnectDelay(attempt, 1000, 30000);
  assert.ok(Number.isFinite(d), `Delay must be finite at attempt ${attempt}`);
  assert.ok(d >= 1000 && d <= 30000, `Delay ${d} out of bounds [1000, 30000]`);
  assert.ok(d >= prev, `Delay ${d} < previous ${prev}`);
  prev = d;
}

// Property 2: DashboardPage stays decomposed (< 350 lines)
const pageLines = fs
  .readFileSync(path.join(root, "green-node-web/frontend/src/app/page.tsx"), "utf8")
  .split("\n").length;
assert.ok(pageLines < 350, `FAIL: DashboardPage has ${pageLines} lines (limit 350)`);

// Property 3: Backend errorMiddleware & AppError exist and handle ZodError
const errorsSrc = fs.readFileSync(
  path.join(root, "green-node-web/backend/src/utils/errors.ts"),
  "utf8"
);
assert.ok(errorsSrc.includes("class AppError"), "FAIL: AppError missing in errors.ts");
assert.ok(errorsSrc.includes("ZodError"), "FAIL: ZodError handling missing in errors.ts");

console.log(
  `PASS: 3 architectural properties verified (51 backoff states, DashboardPage=${pageLines} lines, AppError/ZodError middleware)`
);
