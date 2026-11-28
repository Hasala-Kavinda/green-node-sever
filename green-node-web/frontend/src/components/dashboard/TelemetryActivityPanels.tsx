"use client";

import React from "react";
import { Activity, Power, RefreshCw, Trash2 } from "lucide-react";
import type { Device, Greenhouse, Reading } from "@/lib/api";
import type { ModuleActivityEntry } from "@/lib/deviceMeta";

interface TelemetryActivityPanelsProps {
  focusedSensorDevice: Device | null;
  activeGreenhouse: Greenhouse | null;
  recentReadings: Reading[];
  activityEntries: ModuleActivityEntry[];
  activityFilter: "all" | "actuators";
  onChangeActivityFilter: (filter: "all" | "actuators") => void;
  onRefreshLogs: () => void;
  onClearLogs: () => void;
}

export default function TelemetryActivityPanels({
  focusedSensorDevice,
  activeGreenhouse,
  recentReadings,
  activityEntries,
  activityFilter,
  onChangeActivityFilter,
  onRefreshLogs,
  onClearLogs,
}: TelemetryActivityPanelsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-[#141417] border border-[#282830] rounded-2xl p-6 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-white flex items-center space-x-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            <span>
              Live Feed (
              {focusedSensorDevice
                ? `${focusedSensorDevice.name} • ${focusedSensorDevice.plant || activeGreenhouse?.plant || "Crop"}`
                : `${activeGreenhouse?.name || "Modules"} - ${activeGreenhouse?.plant || "Crop"}`}
              )
            </span>
          </h3>
          <span className="text-xs text-[#8E8E93]">
            {recentReadings.length} Ingested Packets
          </span>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#24242A] text-[#8E8E93] text-xs uppercase tracking-wider">
                <th className="py-2.5 px-3">Time</th>
                <th className="py-2.5 px-3">Wi-Fi</th>
                <th className="py-2.5 px-3">Temp</th>
                <th className="py-2.5 px-3">Humidity</th>
                <th className="py-2.5 px-3">Soil</th>
                <th className="py-2.5 px-3">Lux</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202026]">
              {recentReadings.slice(0, 7).map((r, i) => (
                <tr key={i} className="hover:bg-[#1A1A20] transition">
                  <td className="py-2.5 px-3 text-[#A1A1A6] whitespace-nowrap text-xs">
                    {new Date(r.timestamp).toLocaleTimeString()}
                  </td>
                  <td className="py-2.5 px-3 text-cyan-300 font-mono text-xs">
                    {r.wifiSsid || "--"}
                  </td>
                  <td className="py-2.5 px-3 text-emerald-400 font-medium">
                    {typeof r.temperature === "number" ? `${r.temperature.toFixed(1)}°C` : "--"}
                  </td>
                  <td className="py-2.5 px-3 text-cyan-400 font-medium">
                    {typeof r.humidity === "number" ? `${r.humidity.toFixed(1)}%` : "--"}
                  </td>
                  <td className="py-2.5 px-3 text-purple-400 font-medium">
                    {typeof r.soilMoisture === "number" ? `${r.soilMoisture.toFixed(1)}%` : "--"}
                  </td>
                  <td className="py-2.5 px-3 text-amber-400 font-medium">
                    {typeof r.light === "number" ? `${r.light.toFixed(0)} lx` : "--"}
                  </td>
                </tr>
              ))}
              {recentReadings.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#6E6E73] text-sm">
                    No telemetry packets for this module yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-[#141417] border border-[#282830] rounded-2xl p-6 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-semibold text-white flex items-center space-x-2">
            <Power className="w-4 h-4 text-amber-400" />
            <span>Module &amp; Actuator Activity Log</span>
          </h3>
          <div className="flex items-center space-x-2">
            <div className="inline-flex rounded-lg bg-[#0E0E12] border border-[#24242C] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => onChangeActivityFilter("all")}
                className={`px-2.5 py-1 rounded-md transition ${
                  activityFilter === "all"
                    ? "bg-[#24242E] text-white font-medium"
                    : "text-[#8E8E93] hover:text-white"
                }`}
              >
                All Modules
              </button>
              <button
                type="button"
                onClick={() => onChangeActivityFilter("actuators")}
                className={`px-2.5 py-1 rounded-md transition ${
                  activityFilter === "actuators"
                    ? "bg-amber-500/20 text-amber-300 font-medium"
                    : "text-[#8E8E93] hover:text-white"
                }`}
              >
                Actuators
              </button>
            </div>
            <button
              type="button"
              onClick={onRefreshLogs}
              className="p-1.5 hover:text-white text-[#8E8E93] transition"
              title="Refresh module activity"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClearLogs}
              className="p-1.5 hover:text-rose-400 text-[#8E8E93] transition"
              title="Clear activity logs"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#24242A] text-[#8E8E93] text-xs uppercase tracking-wider">
                <th className="py-2.5 px-3">Device</th>
                <th className="py-2.5 px-3">What Happened</th>
                <th className="py-2.5 px-3 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202026]">
              {activityEntries.slice(0, 7).map((entry) => (
                <tr key={entry.id} className="hover:bg-[#1A1A20] transition">
                  <td className="py-2.5 px-3 align-top">
                    <div className="flex flex-col">
                      <span className="text-white font-medium truncate max-w-[160px]" title={entry.deviceName}>
                        {entry.deviceName}
                      </span>
                      <div className="flex items-center space-x-1.5 mt-1">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-semibold ${
                            entry.isActuator
                              ? "bg-amber-500/10 text-amber-300"
                              : "bg-cyan-500/10 text-cyan-300"
                          }`}
                        >
                          {entry.deviceTypeLabel}
                        </span>
                        {entry.deviceSubLabel && (
                          <span className="text-xs font-mono text-[#6E6E73]">
                            {entry.deviceSubLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 align-top">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[#D1D1D6] text-xs line-clamp-2 max-w-[260px]" title={entry.whatHappened}>
                        {entry.whatHappened}
                      </span>
                      <div>
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-xs font-bold uppercase ${
                            entry.status === "failed"
                              ? "bg-rose-500/10 text-rose-400"
                              : entry.status === "warning" || entry.status === "pending"
                              ? "bg-amber-500/10 text-amber-400"
                              : entry.status === "dispatched"
                              ? "bg-cyan-500/10 text-cyan-300"
                              : "bg-emerald-500/10 text-emerald-400"
                          }`}
                        >
                          {entry.status}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td
                    className="py-2.5 px-3 text-[#6E6E73] text-xs whitespace-nowrap text-right align-top"
                    title={new Date(entry.timestamp).toLocaleString()}
                  >
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </td>
                </tr>
              ))}
              {activityEntries.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-[#6E6E73] text-sm">
                    {activityFilter === "actuators"
                      ? "No actuator activity recorded yet."
                      : "No module or actuator activity recorded yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
