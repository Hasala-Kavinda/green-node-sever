import { request } from "../http";
import type { Reading } from "./types";

export async function fetchReadings(options: {
  deviceId?: string;
  greenhouseId?: string;
  companyId?: string;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}): Promise<Reading[]> {
  try {
    const params = new URLSearchParams();
    if (options.deviceId) params.append("deviceId", options.deviceId);
    if (options.greenhouseId) params.append("greenhouseId", options.greenhouseId);
    if (options.companyId) params.append("companyId", options.companyId);
    if (options.limit) params.append("limit", options.limit.toString());
    if (options.sortBy) params.append("sortBy", options.sortBy);
    if (options.sortOrder) params.append("sortOrder", options.sortOrder);

    const queryStr = params.toString() ? `?${params.toString()}` : "";
    const json = await request<{ items?: Reading[]; data?: Reading[] }>(
      `/api/readings${queryStr}`
    );
    return json.items || json.data || [];
  } catch {
    return [];
  }
}

export async function fetchLatestReading(
  deviceId?: string,
  greenhouseId?: string
): Promise<Reading | null> {
  try {
    const params = new URLSearchParams();
    if (deviceId) params.append("deviceId", deviceId);
    if (greenhouseId) params.append("greenhouseId", greenhouseId);

    const json = await request<{ data?: Reading }>(
      `/api/readings/latest?${params.toString()}`
    );
    return json.data || null;
  } catch {
    return null;
  }
}

export async function fetchStats(
  deviceId?: string,
  hours = 24,
  greenhouseId?: string
) {
  try {
    const params = new URLSearchParams();
    params.append("hours", hours.toString());
    if (deviceId) params.append("deviceId", deviceId);
    if (greenhouseId) params.append("greenhouseId", greenhouseId);

    const json = await request<{ data?: unknown }>(
      `/api/readings/stats?${params.toString()}`
    );
    return json.data || null;
  } catch {
    return null;
  }
}

export async function sendTestReading(payload: Partial<Reading>) {
  return request("/api/readings", {
    method: "POST",
    body: payload,
  });
}
