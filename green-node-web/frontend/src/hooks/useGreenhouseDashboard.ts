"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clearAllLogs,
  clearHubCommands,
  deleteDevice,
  fetchDevices,
  fetchGreenhouseOverview,
  fetchGreenhouses,
  fetchHubCommands,
  fetchLatestReading,
  fetchLogs,
  fetchReadings,
  type Device,
  type Greenhouse,
  type HubCommandRecord,
  type Reading,
  type SystemLog,
} from "@/lib/api";
import {
  buildModuleActivityEntries,
  getActuatorMetaMap,
  getModuleCategory,
} from "@/lib/deviceMeta";
import { useTelemetrySocket, type TelemetrySocketMessage } from "./useTelemetrySocket";

function readCachedJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function useGreenhouseDashboard(isAuthenticated: boolean) {
  const [selectedCompanyId] = useState<string>(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("green_node_selected_company") || "all"
      : "all"
  );
  const [activeGreenhouseId, setActiveGreenhouseId] = useState<string>(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("green_node_active_greenhouse") || ""
      : ""
  );
  const [hasConfirmedGreenhouse, setHasConfirmedGreenhouse] = useState(false);
  const [activeGreenhouse, setActiveGreenhouse] = useState<Greenhouse | null>(() =>
    readCachedJson<Greenhouse | null>("green_node_cached_greenhouse", null)
  );
  const [greenhouseDevices, setGreenhouseDevices] = useState<Device[]>(() =>
    readCachedJson<Device[]>("green_node_cached_gh_devices", [])
  );
  const [isLoadingGreenhouseData, setIsLoadingGreenhouseData] = useState(false);
  const [greenhouses, setGreenhouses] = useState<Greenhouse[]>([]);
  const [isLoadingGreenhouses, setIsLoadingGreenhouses] = useState(true);
  const [greenhouseLoadError, setGreenhouseLoadError] = useState<string | null>(null);
  const [greenhouseDataError, setGreenhouseDataError] = useState<string | null>(null);
  const [allDevices, setAllDevices] = useState<Device[]>(() =>
    readCachedJson<Device[]>("green_node_cached_devices", [])
  );
  const [deviceViewFilter, setDeviceViewFilter] = useState<"all" | "current">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("green_node_device_filter");
      if (saved === "all" || saved === "current") return saved;
    }
    return "current";
  });
  const [copiedDeviceId, setCopiedDeviceId] = useState<string | null>(null);
  const [focusedActuatorId, setFocusedActuatorId] = useState<string | null>(null);
  const [moduleCategoryFilter, setModuleCategoryFilter] = useState<
    "all" | "sensor" | "actuator"
  >("all");

  const [focusedDeviceId, setFocusedDeviceId] = useState<string | null>(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("green_node_focused_device") || null
      : null
  );
  const [focusedLatestReading, setFocusedLatestReading] = useState<Reading | null>(() => {
    if (typeof window === "undefined") return null;
    const savedDev = localStorage.getItem("green_node_focused_device");
    return savedDev ? readCachedJson<Reading | null>(`green_node_latest_${savedDev}`, null) : null;
  });
  const [recentReadings, setRecentReadings] = useState<Reading[]>(() => {
    if (typeof window === "undefined") return [];
    const savedDev = localStorage.getItem("green_node_focused_device");
    return savedDev ? readCachedJson<Reading[]>(`green_node_readings_${savedDev}`, []) : [];
  });

  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [hubCommands, setHubCommands] = useState<HubCommandRecord[]>([]);
  const [activityFilter, setActivityFilter] = useState<"all" | "actuators">("all");
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [liveHubCmdUpdate, setLiveHubCmdUpdate] = useState<{
    seq: number;
    record?: HubCommandRecord;
    cleared?: boolean;
  } | null>(null);

  const focusedDeviceIdRef = useRef<string | null>(focusedDeviceId);
  focusedDeviceIdRef.current = focusedDeviceId;
  const greenhouseLoadRequestRef = useRef(0);
  const deviceViewFilterRef = useRef(deviceViewFilter);
  deviceViewFilterRef.current = deviceViewFilter;

  const notify = useCallback((msg: { type: "success" | "error"; text: string }) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 4000);
  }, []);

  const loadFocusedNodeData = useCallback(async (devId: string) => {
    if (!devId) return;
    try {
      const [reading, readings] = await Promise.all([
        fetchLatestReading(devId),
        fetchReadings({ deviceId: devId, limit: 30, sortBy: "timestamp", sortOrder: "desc" }),
      ]);

      if (focusedDeviceIdRef.current && focusedDeviceIdRef.current !== devId) {
        return;
      }

      const effectiveLatest = reading || (readings.length > 0 ? readings[0] : null);
      if (effectiveLatest) {
        setFocusedLatestReading(effectiveLatest);
        if (typeof window !== "undefined") {
          localStorage.setItem(`green_node_latest_${devId}`, JSON.stringify(effectiveLatest));
        }
      } else {
        setFocusedLatestReading(null);
        if (typeof window !== "undefined") {
          localStorage.removeItem(`green_node_latest_${devId}`);
        }
      }

      if (readings.length > 0) {
        setRecentReadings(readings);
        if (typeof window !== "undefined") {
          localStorage.setItem(`green_node_readings_${devId}`, JSON.stringify(readings));
        }
      } else if (effectiveLatest) {
        setRecentReadings([effectiveLatest]);
        if (typeof window !== "undefined") {
          localStorage.setItem(`green_node_readings_${devId}`, JSON.stringify([effectiveLatest]));
        }
      } else {
        setRecentReadings([]);
        if (typeof window !== "undefined") {
          localStorage.removeItem(`green_node_readings_${devId}`);
        }
      }
    } catch (err) {
      console.error("Error loading node telemetry:", err);
    }
  }, []);

  const loadGreenhouseData = useCallback(
    async (ghId: string, preloadedDevices?: Device[]) => {
      if (!ghId) return;
      const requestId = ++greenhouseLoadRequestRef.current;
      setIsLoadingGreenhouseData(true);
      setGreenhouseDataError(null);
      try {
        const [overview, devs] = await Promise.all([
          fetchGreenhouseOverview(ghId),
          preloadedDevices ? Promise.resolve(preloadedDevices) : fetchDevices(),
        ]);
        if (requestId !== greenhouseLoadRequestRef.current) return;
        if (!overview) throw new Error(`Could not load ${ghId} greenhouse details`);

        if (Array.isArray(devs)) {
          setAllDevices(devs);
          if (typeof window !== "undefined") {
            localStorage.setItem("green_node_cached_devices", JSON.stringify(devs));
          }
        }
        setActiveGreenhouse(overview);
        const ghDevs = overview.devices || [];
        setGreenhouseDevices(ghDevs);
        if (typeof window !== "undefined") {
          localStorage.setItem("green_node_cached_greenhouse", JSON.stringify(overview));
          localStorage.setItem("green_node_cached_gh_devices", JSON.stringify(ghDevs));
        }

        const savedDevId =
          typeof window !== "undefined" ? localStorage.getItem("green_node_focused_device") : null;
        const targetId = focusedDeviceIdRef.current || savedDevId;
        const ghSensors = ghDevs.filter((d) => getModuleCategory(d) === "sensor");
        const allSensors = (devs || []).filter((d) => getModuleCategory(d) === "sensor");

        const devInGh = ghSensors.find((d) => d.deviceId === targetId);
        const devInAll = allSensors.find((d) => d.deviceId === targetId);

        const chosenDeviceId =
          devInGh?.deviceId ||
          (deviceViewFilterRef.current === "all" ? devInAll?.deviceId : undefined) ||
          ghSensors[0]?.deviceId ||
          devInAll?.deviceId ||
          allSensors[0]?.deviceId ||
          null;

        if (chosenDeviceId) {
          setFocusedDeviceId(chosenDeviceId);
          if (typeof window !== "undefined") {
            localStorage.setItem("green_node_focused_device", chosenDeviceId);
          }
          await loadFocusedNodeData(chosenDeviceId);
        } else {
          setFocusedDeviceId(null);
          setFocusedLatestReading(null);
          setRecentReadings([]);
        }
      } catch (err) {
        if (requestId !== greenhouseLoadRequestRef.current) return;
        setGreenhouseDataError(
          err instanceof Error ? err.message : "Could not load greenhouse details"
        );
      } finally {
        if (requestId === greenhouseLoadRequestRef.current) {
          setIsLoadingGreenhouseData(false);
        }
      }
    },
    [loadFocusedNodeData]
  );

  const loadHierarchy = useCallback(async () => {
    setIsLoadingGreenhouses(true);
    setGreenhouseLoadError(null);
    greenhouseLoadRequestRef.current += 1;
    try {
      const [ghs, devs] = await Promise.all([fetchGreenhouses(), fetchDevices()]);
      setGreenhouses(ghs);
      if (Array.isArray(devs)) {
        setAllDevices(devs);
        if (typeof window !== "undefined") {
          localStorage.setItem("green_node_cached_devices", JSON.stringify(devs));
        }
      }

      if (ghs.length > 0) {
        const savedGh =
          typeof window !== "undefined" ? localStorage.getItem("green_node_active_greenhouse") : null;
        const targetGhId = savedGh && ghs.some((g) => g.greenhouseId === savedGh) ? savedGh : "";
        setActiveGreenhouseId(targetGhId);
        if (targetGhId) {
          if (typeof window !== "undefined") {
            localStorage.setItem("green_node_active_greenhouse", targetGhId);
          }
          await loadGreenhouseData(targetGhId, devs);
        } else {
          setActiveGreenhouse(null);
          setGreenhouseDevices([]);
          setDeviceViewFilter("current");
          if (typeof window !== "undefined") {
            localStorage.removeItem("green_node_active_greenhouse");
            localStorage.setItem("green_node_device_filter", "current");
          }
        }
      } else {
        setActiveGreenhouseId("");
        setActiveGreenhouse(null);
        setGreenhouseDevices([]);
        setDeviceViewFilter("current");
      }
    } catch (err) {
      setGreenhouseLoadError(err instanceof Error ? err.message : "Could not load greenhouses");
    } finally {
      setIsLoadingGreenhouses(false);
    }
  }, [loadGreenhouseData]);

  const loadLogs = useCallback(async () => {
    try {
      const [list, cmds] = await Promise.all([fetchLogs(50), fetchHubCommands(30)]);
      setLogs(list);
      setHubCommands(cmds);
    } catch {
      // ignore
    }
  }, []);

  const handleSocketMessage = useCallback(
    (payload: TelemetrySocketMessage) => {
      if (payload.event === "new_reading" && payload.data) {
        const reading = payload.data as Reading;
        const updateDeviceItem = (dev: Device) =>
          dev.deviceId === reading.deviceId
            ? {
                ...dev,
                status: "online" as const,
                isOnline: true,
                lastSeen: reading.timestamp,
                latestReading: {
                  temperature: reading.temperature,
                  humidity: reading.humidity,
                  soilMoisture: reading.soilMoisture,
                  light: reading.light,
                  espTemperature: reading.espTemperature,
                  wifiSsid: reading.wifiSsid,
                  timestamp: reading.timestamp,
                },
              }
            : dev;

        setGreenhouseDevices((prev) => prev.map(updateDeviceItem));
        setAllDevices((prev) => prev.map(updateDeviceItem));

        if (focusedDeviceIdRef.current && reading.deviceId === focusedDeviceIdRef.current) {
          setFocusedLatestReading(reading);
          setRecentReadings((prev) => {
            const nextReadings = [
              reading,
              ...prev.filter((r) => r.timestamp !== reading.timestamp),
            ].slice(0, 30);
            if (typeof window !== "undefined") {
              localStorage.setItem(
                `green_node_readings_${reading.deviceId}`,
                JSON.stringify(nextReadings)
              );
              localStorage.setItem(
                `green_node_latest_${reading.deviceId}`,
                JSON.stringify(reading)
              );
            }
            return nextReadings;
          });
        }
      } else if (payload.event === "device_heartbeat" && payload.data) {
        const heartbeatDev = payload.data as { deviceId?: string; lastSeen?: string };
        if (heartbeatDev.deviceId) {
          const updateHb = (dev: Device) =>
            dev.deviceId === heartbeatDev.deviceId
              ? { ...dev, status: "online" as const, isOnline: true, lastSeen: heartbeatDev.lastSeen }
              : dev;
          setGreenhouseDevices((prev) => prev.map(updateHb));
          setAllDevices((prev) => prev.map(updateHb));
        }
      } else if (payload.event === "device_status_changed" && payload.data) {
        const statusUpdate = payload.data as {
          deviceId?: string;
          status: NonNullable<Device["status"]>;
          isOnline: boolean;
          lastSeen?: string;
        };
        if (statusUpdate.deviceId) {
          const updateStatus = (dev: Device) =>
            dev.deviceId === statusUpdate.deviceId
              ? {
                  ...dev,
                  status: statusUpdate.status,
                  isOnline: statusUpdate.isOnline,
                  lastSeen: statusUpdate.lastSeen || dev.lastSeen,
                }
              : dev;
          setGreenhouseDevices((prev) => prev.map(updateStatus));
          setAllDevices((prev) => prev.map(updateStatus));
        }
      } else if (payload.event === "device_updated" && payload.data) {
        const updatedDev = payload.data as Device;
        if (updatedDev.deviceId) {
          const mergeUpdated = (dev: Device) =>
            dev.deviceId === updatedDev.deviceId ? { ...dev, ...updatedDev } : dev;
          setGreenhouseDevices((prev) => prev.map(mergeUpdated));
          setAllDevices((prev) => prev.map(mergeUpdated));
        }
      } else if (
        payload.event === "device_registered" ||
        payload.event === "device_deleted" ||
        payload.event === "device_unregistered"
      ) {
        void loadHierarchy();
      } else if (
        (payload.event === "hub_command_queued" || payload.event === "hub_command_updated") &&
        payload.data
      ) {
        const rec = payload.data as HubCommandRecord;
        setHubCommands((prev) => {
          const idx = prev.findIndex((c) => c.commandId === rec.commandId);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = rec;
            return next;
          }
          return [rec, ...prev].slice(0, 30);
        });
        setLiveHubCmdUpdate((prev) => ({ seq: (prev?.seq || 0) + 1, record: rec }));
      } else if (payload.event === "hub_commands_cleared") {
        setHubCommands([]);
        setLiveHubCmdUpdate((prev) => ({ seq: (prev?.seq || 0) + 1, cleared: true }));
      }
    },
    [loadHierarchy]
  );

  const { status: socketStatus } = useTelemetrySocket({
    enabled: isAuthenticated,
    onMessage: handleSocketMessage,
  });

  useEffect(() => {
    if (!isAuthenticated) return;
    void loadHierarchy();
    void loadLogs();
  }, [isAuthenticated, loadHierarchy, loadLogs]);

  useEffect(() => {
    if (!isAuthenticated || !activeGreenhouseId) return;
    void loadGreenhouseData(activeGreenhouseId);
  }, [activeGreenhouseId, isAuthenticated, loadGreenhouseData]);

  const baseDisplayedModules = useMemo(
    () =>
      deviceViewFilter === "all"
        ? selectedCompanyId === "all"
          ? allDevices
          : allDevices.filter((d) => d.companyId === selectedCompanyId)
        : greenhouseDevices,
    [allDevices, deviceViewFilter, greenhouseDevices, selectedCompanyId]
  );

  const displayedModules = useMemo(
    () =>
      moduleCategoryFilter === "all"
        ? baseDisplayedModules
        : baseDisplayedModules.filter((d) => getModuleCategory(d) === moduleCategoryFilter),
    [baseDisplayedModules, moduleCategoryFilter]
  );

  useEffect(() => {
    const sensorModules = baseDisplayedModules.filter((d) => getModuleCategory(d) === "sensor");
    if (sensorModules.length === 0) return;

    const inList = focusedDeviceId
      ? sensorModules.some((d) => d.deviceId === focusedDeviceId)
      : false;
    if (!inList) {
      const topSensor = sensorModules[0];
      setFocusedDeviceId(topSensor.deviceId);
      if (typeof window !== "undefined") {
        localStorage.setItem("green_node_focused_device", topSensor.deviceId);
      }
      void loadFocusedNodeData(topSensor.deviceId);
    }
  }, [baseDisplayedModules, focusedDeviceId, loadFocusedNodeData]);

  const handleSelectGreenhouse = useCallback(
    (greenhouse: Greenhouse) => {
      greenhouseLoadRequestRef.current += 1;
      setActiveGreenhouseId(greenhouse.greenhouseId);
      setActiveGreenhouse(greenhouse);
      setGreenhouseDevices([]);
      setIsLoadingGreenhouseData(true);
      setDeviceViewFilter("current");
      setHasConfirmedGreenhouse(true);
      if (typeof window !== "undefined") {
        localStorage.setItem("green_node_active_greenhouse", greenhouse.greenhouseId);
        localStorage.setItem("green_node_device_filter", "current");
      }
      if (greenhouse.greenhouseId === activeGreenhouseId) {
        void loadGreenhouseData(greenhouse.greenhouseId);
      }
    },
    [activeGreenhouseId, loadGreenhouseData]
  );

  const handleSelectModule = useCallback(
    (dev: Device) => {
      if (getModuleCategory(dev) === "actuator") {
        setFocusedActuatorId(dev.deviceId);
        return;
      }
      setFocusedDeviceId(dev.deviceId);
      if (typeof window !== "undefined") {
        localStorage.setItem("green_node_focused_device", dev.deviceId);
      }
      void loadFocusedNodeData(dev.deviceId);
      if (dev.greenhouseId && dev.greenhouseId !== activeGreenhouseId) {
        setActiveGreenhouseId(dev.greenhouseId);
        if (typeof window !== "undefined") {
          localStorage.setItem("green_node_active_greenhouse", dev.greenhouseId);
        }
      }
    },
    [activeGreenhouseId, loadFocusedNodeData]
  );

  const handleCommandCreated = useCallback((record: HubCommandRecord) => {
    setHubCommands((prev) => {
      if (prev.some((c) => c.commandId === record.commandId)) return prev;
      return [record, ...prev].slice(0, 30);
    });
    setLiveHubCmdUpdate((prev) => ({ seq: (prev?.seq ?? 0) + 1, record }));
  }, []);

  const handleCopyUuid = useCallback((uuid: string) => {
    navigator.clipboard.writeText(uuid);
    setCopiedDeviceId(uuid);
    setFeedbackMsg({ type: "success", text: `Copied UUID: ${uuid}` });
    setTimeout(() => setCopiedDeviceId(null), 2500);
    setTimeout(() => setFeedbackMsg(null), 3000);
  }, []);

  const handleDeleteDevice = useCallback(
    async (e: React.MouseEvent, dev: Device) => {
      e.stopPropagation();
      const isActuator = getModuleCategory(dev) === "actuator";
      if (
        !confirm(
          `Are you sure you want to unregister ${isActuator ? "actuator" : "sensor module"} "${dev.name}" (${dev.deviceId})? Unregistered modules will be rejected with 403 Forbidden.`
        )
      ) {
        return;
      }
      try {
        await deleteDevice(dev.deviceId);
        if (typeof window !== "undefined") {
          localStorage.removeItem(`green_node_readings_${dev.deviceId}`);
          localStorage.removeItem(`green_node_latest_${dev.deviceId}`);
          try {
            const metaMap = getActuatorMetaMap();
            if (dev.deviceId in metaMap) {
              delete metaMap[dev.deviceId];
              localStorage.setItem("green_node_actuator_meta", JSON.stringify(metaMap));
            }
          } catch {}
          if (dev.deviceId === focusedDeviceId) {
            localStorage.removeItem("green_node_focused_device");
          }
        }
        if (dev.deviceId === focusedDeviceId) {
          setFocusedDeviceId(null);
          setFocusedLatestReading(null);
          setRecentReadings([]);
        }
        if (dev.deviceId === focusedActuatorId) {
          setFocusedActuatorId(null);
        }
        notify({
          type: "success",
          text: `${isActuator ? "Actuator" : "Sensor module"} "${dev.name}" unregistered successfully.`,
        });
        await loadHierarchy();
      } catch (err) {
        alert("Failed to unregister: " + (err instanceof Error ? err.message : "Unknown error"));
      }
    },
    [focusedActuatorId, focusedDeviceId, loadHierarchy, notify]
  );

  const handleClearLogs = useCallback(async () => {
    if (!confirm("Are you sure you want to clear module & actuator activity logs?")) return;
    try {
      const [logsCleared, commandsCleared] = await Promise.all([
        clearAllLogs(),
        clearHubCommands(),
      ]);
      if (logsCleared) setLogs([]);
      if (commandsCleared) {
        setHubCommands([]);
        setLiveHubCmdUpdate((prev) => ({ seq: (prev?.seq ?? 0) + 1, cleared: true }));
      }
      if (!logsCleared || !commandsCleared) {
        notify({ type: "error", text: "Some activity records could not be cleared." });
        return;
      }
      notify({ type: "success", text: "Activity records cleared." });
    } catch (err) {
      notify({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to clear activity records.",
      });
    }
  }, [notify]);

  const moduleActivityEntries = useMemo(
    () => buildModuleActivityEntries(hubCommands, logs, allDevices, activityFilter),
    [activityFilter, allDevices, hubCommands, logs]
  );

  const focusedSensorDevice = useMemo(
    () =>
      allDevices.find((d) => d.deviceId === focusedDeviceId && getModuleCategory(d) === "sensor") ||
      null,
    [allDevices, focusedDeviceId]
  );

  return {
    socketStatus,
    activeGreenhouseId,
    hasConfirmedGreenhouse,
    setHasConfirmedGreenhouse,
    activeGreenhouse,
    greenhouseDevices,
    isLoadingGreenhouseData,
    greenhouses,
    isLoadingGreenhouses,
    greenhouseLoadError,
    greenhouseDataError,
    allDevices,
    displayedModules,
    deviceViewFilter,
    setDeviceViewFilter,
    moduleCategoryFilter,
    setModuleCategoryFilter,
    copiedDeviceId,
    focusedActuatorId,
    setFocusedActuatorId,
    focusedDeviceId,
    focusedLatestReading,
    focusedSensorDevice,
    recentReadings,
    activityFilter,
    setActivityFilter,
    moduleActivityEntries,
    feedbackMsg,
    liveHubCmdUpdate,
    loadHierarchy,
    loadGreenhouseData,
    loadLogs,
    notify,
    handleSelectGreenhouse,
    handleSelectModule,
    handleCommandCreated,
    handleCopyUuid,
    handleDeleteDevice,
    handleClearLogs,
    clearHubCommandsState: () => {
      setHubCommands([]);
      setLiveHubCmdUpdate((prev) => ({ seq: (prev?.seq ?? 0) + 1, cleared: true }));
    },
    cancelGreenhouseLoad: () => {
      greenhouseLoadRequestRef.current += 1;
      setHasConfirmedGreenhouse(false);
    },
  };
}
