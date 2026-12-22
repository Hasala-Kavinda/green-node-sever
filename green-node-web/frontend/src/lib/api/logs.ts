import { request } from "../http";
import type { SystemLog } from "./types";

export async function fetchLogs(limit = 30): Promise<SystemLog[]> {
  try {
    const json = await request<{ items?: SystemLog[]; data?: SystemLog[] }>(
      `/api/logs?limit=${limit}`
    );
    return json.items || json.data || [];
  } catch {
    return [];
  }
}

export async function clearAllLogs(): Promise<boolean> {
  try {
    await request("/api/logs", { method: "DELETE" });
    return true;
  } catch {
    return false;
  }
}
