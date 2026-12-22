import { request } from "../http";
import type { Greenhouse } from "./types";

export async function fetchGreenhouses(companyId?: string): Promise<Greenhouse[]> {
  const query = companyId ? `?companyId=${encodeURIComponent(companyId)}` : "";
  const json = await request<{ data?: Greenhouse[] }>(`/api/greenhouses${query}`);
  return json.data || [];
}

export async function fetchGreenhouseOverview(
  greenhouseId: string
): Promise<Greenhouse | null> {
  try {
    const json = await request<{ data?: Greenhouse }>(
      `/api/greenhouses/${encodeURIComponent(greenhouseId)}/overview`
    );
    return json.data || null;
  } catch {
    return null;
  }
}

export async function createGreenhouse(data: {
  greenhouseId?: string;
  companyId: string;
  name: string;
  plant: string;
  description?: string;
}): Promise<Greenhouse> {
  const json = await request<{ data: Greenhouse }>("/api/greenhouses", {
    method: "POST",
    body: data,
  });
  return json.data;
}

export async function assignDeviceToGreenhouse(
  greenhouseId: string,
  deviceId: string
) {
  return request(`/api/greenhouses/${encodeURIComponent(greenhouseId)}/assign`, {
    method: "POST",
    body: { deviceId },
  });
}
