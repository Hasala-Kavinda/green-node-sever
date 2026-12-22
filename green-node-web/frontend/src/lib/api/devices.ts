import { request } from "../http";
import type { Device } from "./types";

export async function fetchDevices(
  greenhouseId?: string,
  companyId?: string
): Promise<Device[]> {
  const params = new URLSearchParams();
  if (greenhouseId) params.append("greenhouseId", greenhouseId);
  if (companyId) params.append("companyId", companyId);
  const queryStr = params.toString() ? `?${params.toString()}` : "";

  const json = await request<{ data?: Device[] }>(`/api/devices${queryStr}`);
  return json.data || [];
}

export async function registerDevice(data: {
  deviceId?: string;
  name?: string;
  greenhouseId?: string;
  moduleCategory?: "sensor" | "actuator";
  sensorType?: string;
  actuatorType?: string;
  subNodeId?: string;
  location?: string;
}): Promise<Device> {
  const json = await request<{ data: Device }>("/api/devices", {
    method: "POST",
    body: data,
  });
  return json.data;
}

export async function deleteDevice(deviceId: string): Promise<boolean> {
  await request(`/api/devices/${encodeURIComponent(deviceId)}`, {
    method: "DELETE",
  });
  return true;
}

export async function pingDevice(deviceId: string) {
  return request<Record<string, any>>(`/api/devices/${encodeURIComponent(deviceId)}/health`);
}

export async function pingKeepAlive() {
  return request<{ status?: string; [key: string]: any }>("/api/keep-alive");
}
