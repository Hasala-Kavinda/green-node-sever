export interface DeviceHealthSummary {
  isOnline: boolean;
  status: 'online' | 'warning' | 'offline';
  secondsSinceLastSeen: number;
}

/**
 * Computes device online/warning/offline health from lastSeen and actuator probe state.
 */
export function computeDeviceHealth(device: {
  lastSeen?: Date | string | null;
  heartbeatTimeoutSeconds?: number;
  moduleCategory?: string;
  sensorType?: string;
  ipAddress?: string;
  status?: string;
}): DeviceHealthSummary {
  const lastSeenTime = device.lastSeen ? new Date(device.lastSeen).getTime() : 0;
  const now = Date.now();
  const secondsSinceLastSeen = Math.max(0, Math.floor((now - lastSeenTime) / 1000));
  const timeout = device.heartbeatTimeoutSeconds || 60;

  const isActuator =
    device.moduleCategory === 'actuator' || device.sensorType === 'actuator';
  const hasRecentHeartbeat = secondsSinceLastSeen <= timeout;

  if (
    isActuator &&
    device.ipAddress &&
    !hasRecentHeartbeat &&
    (device.status === 'warning' || device.status === 'offline')
  ) {
    return {
      isOnline: false,
      status: device.status,
      secondsSinceLastSeen
    };
  }

  let status: 'online' | 'warning' | 'offline' = 'online';
  let isOnline = false;

  if (hasRecentHeartbeat) {
    status = 'online';
    isOnline = true;
  } else if (secondsSinceLastSeen <= timeout * 3) {
    status = 'warning';
    isOnline = false;
  } else {
    status = 'offline';
    isOnline = false;
  }

  return { isOnline, status, secondsSinceLastSeen };
}
