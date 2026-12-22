export interface Reading {
  id?: string;
  deviceId: string;
  companyId?: string;
  companyName?: string;
  companyLocation?: string;
  greenhouseId?: string;
  greenhouseName?: string;
  plant?: string;
  temperature: number;
  humidity: number;
  soilMoisture: number;
  light: number;
  espTemperature?: number;
  wifiSsid?: string;
  metadata?: {
    chip?: string;
    soil_raw?: number;
    light_raw?: number;
    rssi?: number;
  };
  timestamp: string;
  deviceName?: string;
  deviceLocation?: string;
  deviceStatus?: string;
}

export interface Device {
  id?: string;
  deviceId: string;
  name: string;
  companyId?: string;
  companyName?: string;
  companyLocation?: string;
  greenhouseId?: string;
  greenhouseName?: string;
  plant?: string;
  moduleCategory?: "sensor" | "actuator";
  sensorType?: string;
  actuatorType?: string;
  subNodeId?: string;
  location?: string;
  wifiSsid?: string;
  isOnline?: boolean;
  status?: "online" | "warning" | "offline";
  lastSeen?: string;
  ipAddress?: string;
  port?: number;
  rssi?: number;
  latestReading?: {
    temperature: number;
    humidity: number;
    soilMoisture: number;
    light: number;
    espTemperature?: number;
    wifiSsid?: string;
    timestamp: string;
  };
}

export interface Company {
  id?: string;
  companyId: string;
  name: string;
  location: string;
  description?: string;
  totalGreenhouses?: number;
  greenhouses?: Array<{
    greenhouseId: string;
    name: string;
    plant: string;
    assignedDevicesCount: number;
  }>;
}

export interface Greenhouse {
  id?: string;
  greenhouseId: string;
  name: string;
  companyId: string;
  companyName: string;
  companyLocation: string;
  plant: string;
  description?: string;
  assignedDeviceIds: string[];
  totalDevices?: number;
  onlineDevices?: number;
  devices?: Device[];
  summary?: {
    avgTemperature: number | null;
    avgHumidity: number | null;
    avgSoilMoisture: number | null;
    avgLight: number | null;
  };
}

export interface SystemLog {
  id: string;
  deviceId?: string;
  eventType?: string;
  category?: string;
  message: string;
  severity?: "info" | "warning" | "error" | "critical";
  level?: "info" | "warn" | "error" | "success";
  timestamp: string;
}

export type HubCommandType = "cmd" | "pair" | "cancel" | "cfg" | "map" | "maps";
export type HubCommandStatus = "pending" | "dispatched" | "executed" | "failed";

export interface HubCommandRecord {
  _id?: string;
  commandId: string;
  hubId: string;
  type: HubCommandType;
  cliString: string;
  payload: Record<string, any>;
  status: HubCommandStatus;
  resultMessage?: string;
  details?: Record<string, any>;
  requestedBy?: string;
  dispatchedAt?: string;
  executedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface HubStatusInfo {
  isHubPollingActive: boolean;
  lastPollAt: string | null;
  lastHubId: string | null;
  pendingCount: number;
  lastMapsDetails: Record<string, any> | null;
}

export type CreateHubCommandPayload =
  | { type: "cmd"; deviceId: string; action: "on" | "off"; durationS?: number; hubId?: string }
  | { type: "pair"; kind: "sensor" | "irrigation" | "actuator"; name: string; seconds?: number; hubId?: string }
  | { type: "cancel"; hubId?: string }
  | { type: "cfg"; deviceId: string; intervalS: number; hubId?: string }
  | { type: "map"; snId: string; uuid: string; hubId?: string }
  | { type: "maps"; hubId?: string };
