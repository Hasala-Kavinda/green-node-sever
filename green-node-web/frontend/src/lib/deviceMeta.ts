import type { Device, HubCommandRecord, SystemLog } from "@/lib/api";

export interface ActuatorMetaEntry {
  moduleCategory: "sensor" | "actuator";
  actuatorType?: string;
  subNodeId?: string;
}

export function getActuatorMetaMap(): Record<string, ActuatorMetaEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem("green_node_actuator_meta");
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getModuleCategory(dev: Device): "sensor" | "actuator" {
  if (dev.moduleCategory === "actuator" || dev.sensorType === "actuator") return "actuator";
  if (dev.moduleCategory === "sensor") return "sensor";
  const meta = getActuatorMetaMap()[dev.deviceId];
  return meta?.moduleCategory === "actuator" ? "actuator" : "sensor";
}

export function getDeviceStatus(dev: Device): NonNullable<Device["status"]> {
  return dev.status ?? (dev.isOnline ? "online" : "warning");
}

export function getActuatorMeta(dev: Device): { actuatorType: string; subNodeId?: string } {
  const meta = getActuatorMetaMap()[dev.deviceId];
  return {
    actuatorType: dev.actuatorType || meta?.actuatorType || "fan",
    subNodeId: dev.subNodeId || meta?.subNodeId,
  };
}

export interface ModuleActivityEntry {
  id: string;
  isActuator: boolean;
  deviceName: string;
  deviceTypeLabel: string;
  deviceSubLabel?: string;
  whatHappened: string;
  status: "executed" | "dispatched" | "pending" | "failed" | "warning" | "info";
  timestamp: string;
}

export function buildModuleActivityEntries(
  hubCommands: HubCommandRecord[],
  logs: SystemLog[],
  allDevices: Device[],
  activityFilter: "all" | "actuators"
): ModuleActivityEntry[] {
  const resolveDeviceByIdentifier = (identifier?: string): Device | undefined => {
    if (!identifier) return undefined;
    const norm = identifier.toLowerCase();
    return allDevices.find(
      (d) => d.deviceId.toLowerCase() === norm || (d.subNodeId && d.subNodeId.toLowerCase() === norm)
    );
  };

  const commandEntries = hubCommands.map((c): ModuleActivityEntry => {
    const payload = c.payload || {};
    const rawTarget =
      payload.deviceId || payload.uuid || payload.snId || payload.name || c.hubId || "Hub";
    const matched = resolveDeviceByIdentifier(
      (payload.deviceId || payload.uuid || payload.snId) as string | undefined
    );
    const isActuatorDevice = matched ? getModuleCategory(matched) === "actuator" : false;
    const isActuatorCmd =
      c.type === "cmd" ||
      isActuatorDevice ||
      (c.type === "pair" && (payload.kind === "actuator" || payload.kind === "irrigation"));

    const deviceName =
      matched?.name ||
      (c.type === "pair" && payload.name ? String(payload.name) : undefined) ||
      String(rawTarget);

    const deviceTypeLabel = matched
      ? getModuleCategory(matched) === "actuator"
        ? `Actuator • ${getActuatorMeta(matched).actuatorType}`
        : `Sensor • ${matched.sensorType || "Node"}`
      : c.type === "cmd"
      ? "Actuator"
      : c.type === "pair"
      ? String(payload.kind || "Module")
      : "Hub Module";

    const subLabel =
      matched?.subNodeId ||
      (matched?.deviceId
        ? `${matched.deviceId.slice(0, 8)}...`
        : rawTarget !== deviceName
        ? String(rawTarget)
        : undefined);

    let whatHappened = c.cliString;
    if (c.type === "cmd") {
      const action = String(payload.action || "").toUpperCase() || "TRIGGERED";
      const dur = action === "ON" && payload.durationS ? ` (${payload.durationS}s)` : "";
      whatHappened = `Turned ${action}${dur}`;
    } else if (c.type === "pair") {
      whatHappened = `Pairing opened for ${payload.kind || "module"} "${payload.name || ""}" (${payload.seconds ?? 120}s)`;
    } else if (c.type === "cfg") {
      whatHappened = `Report interval set to ${payload.intervalS ?? 60}s`;
    } else if (c.type === "map") {
      whatHappened = `Mapped ${payload.snId || "node"} → ${String(payload.uuid || "").slice(0, 8)}...`;
    } else if (c.type === "cancel") {
      whatHappened = "Cancelled active pairing window";
    } else if (c.type === "maps") {
      whatHappened = "Requested hub node-to-UUID map";
    }

    if (c.resultMessage) {
      whatHappened = `${whatHappened} — ${c.resultMessage}`;
    }

    return {
      id: `cmd-${c.commandId}`,
      isActuator: isActuatorCmd,
      deviceName,
      deviceTypeLabel,
      deviceSubLabel: subLabel,
      whatHappened,
      status: c.status,
      timestamp: c.executedAt || c.dispatchedAt || c.createdAt,
    };
  });

  const logEntries = logs
    .filter(
      (log) =>
        log.category === "device" &&
        !log.message.startsWith("Queued hub CLI command:") &&
        !log.message.startsWith('Hub command "')
    )
    .map((log, idx): ModuleActivityEntry => {
      const matched = resolveDeviceByIdentifier(log.deviceId);
      const isActuator = matched
        ? getModuleCategory(matched) === "actuator"
        : /actuator|fan|pump|valve|relay|irrigation/i.test(log.message);
      const deviceName =
        matched?.name || (log.deviceId ? `${log.deviceId.slice(0, 8)}...` : "Module");
      const deviceTypeLabel = matched
        ? getModuleCategory(matched) === "actuator"
          ? `Actuator • ${getActuatorMeta(matched).actuatorType}`
          : `Sensor • ${matched.sensorType || "Node"}`
        : isActuator
        ? "Actuator"
        : "Module";
      const status: ModuleActivityEntry["status"] =
        log.level === "error" || log.severity === "error"
          ? "failed"
          : log.level === "warn" || log.severity === "warning"
          ? "warning"
          : log.level === "success"
          ? "executed"
          : "info";

      return {
        id: `log-${log.id || idx}`,
        isActuator,
        deviceName,
        deviceTypeLabel,
        deviceSubLabel:
          matched?.subNodeId ||
          (matched?.deviceId ? `${matched.deviceId.slice(0, 8)}...` : undefined),
        whatHappened: log.message,
        status,
        timestamp: log.timestamp,
      };
    });

  return [...commandEntries, ...logEntries]
    .filter((entry) => (activityFilter === "actuators" ? entry.isActuator : true))
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}
