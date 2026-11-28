import { request } from "../http";
import type {
  CreateHubCommandPayload,
  HubCommandRecord,
  HubStatusInfo,
} from "./types";

export async function sendHubCommand(
  payload: CreateHubCommandPayload
): Promise<HubCommandRecord> {
  const json = await request<{ data: HubCommandRecord }>("/api/hub/commands", {
    method: "POST",
    body: payload,
  });
  return json.data;
}

export async function fetchHubCommands(limit = 25): Promise<HubCommandRecord[]> {
  try {
    const json = await request<{ data?: HubCommandRecord[] }>(
      `/api/hub/commands?limit=${limit}`
    );
    return json.data || [];
  } catch {
    return [];
  }
}

export async function fetchHubStatus(): Promise<HubStatusInfo | null> {
  try {
    const json = await request<{ data?: HubStatusInfo }>("/api/hub/status");
    return json.data || null;
  } catch {
    return null;
  }
}

export async function clearHubCommands(): Promise<boolean> {
  try {
    await request("/api/hub/commands", { method: "DELETE" });
    return true;
  } catch {
    return false;
  }
}
