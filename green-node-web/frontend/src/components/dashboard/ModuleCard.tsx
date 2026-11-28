"use client";

import React from "react";
import Link from "next/link";
import { Activity, Check, Copy, Trash2, Wifi } from "lucide-react";
import type { Device, Reading } from "@/lib/api";
import { getActuatorMeta, getDeviceStatus, getModuleCategory } from "@/lib/deviceMeta";

interface ModuleCardProps {
  device: Device;
  isFocused: boolean;
  fallbackReading?: Reading | null;
  activeGreenhouseId: string;
  activeGreenhouseName?: string;
  deviceViewFilter: "all" | "current";
  copiedDeviceId: string | null;
  onSelect: (device: Device) => void;
  onDelete: (e: React.MouseEvent, device: Device) => void;
  onCopyUuid: (uuid: string) => void;
}

export default function ModuleCard({
  device: dev,
  isFocused,
  fallbackReading,
  activeGreenhouseId,
  activeGreenhouseName,
  deviceViewFilter,
  copiedDeviceId,
  onSelect,
  onDelete,
  onCopyUuid,
}: ModuleCardProps) {
  const isActuator = getModuleCategory(dev) === "actuator";
  const deviceStatus = getDeviceStatus(dev);
  const actuatorMeta = getActuatorMeta(dev);
  const r = dev.latestReading || (!isActuator && isFocused ? fallbackReading : undefined);
  const probeLabel = isActuator
    ? `Actuator • ${actuatorMeta.actuatorType.toUpperCase()}`
    : dev.sensorType === "md0869"
    ? "All Modules + MD0869"
    : dev.sensorType === "fc28"
    ? "All Modules + FC-28"
    : dev.sensorType || "Standard Probe";

  return (
    <div
      onClick={() => onSelect(dev)}
      className={`bg-[#141417] border rounded-2xl p-5 cursor-pointer transition relative group ${
        isFocused
          ? isActuator
            ? "border-cyan-500 shadow-xl shadow-cyan-500/15 ring-1 ring-cyan-500/40"
            : "border-emerald-500 shadow-xl shadow-emerald-500/15 ring-1 ring-emerald-500/40"
          : "border-[#282830] hover:border-[#3E3E48]"
      }`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 pr-2">
          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
            <span
              className={`text-base font-bold text-white transition ${
                isActuator ? "group-hover:text-cyan-400" : "group-hover:text-emerald-400"
              }`}
            >
              {dev.name}
            </span>
            <span
              className={`text-xs px-2 py-0.5 rounded uppercase font-bold tracking-wider bg-[#202028] border ${
                isActuator
                  ? "text-cyan-300 border-cyan-500/20"
                  : "text-emerald-400 border-emerald-500/20"
              }`}
            >
              {probeLabel}
            </span>
          </div>

          <div className="text-xs text-[#A1A1A6] mt-1 flex flex-wrap items-center gap-1.5">
            <span className="text-white font-medium">
              {deviceViewFilter === "current"
                ? activeGreenhouseName || dev.greenhouseName
                : dev.greenhouseName || "Greenhouse"}
            </span>
            <span>•</span>
            <span className="text-emerald-400 font-medium">{dev.plant || "Crop"}</span>
            <span>•</span>
            <span>{dev.location || "Zone 1"}</span>
          </div>
        </div>

        <div className="flex items-center space-x-1.5 shrink-0">
          <div
            className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
              deviceStatus === "online"
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                : deviceStatus === "warning"
                ? "bg-amber-500/10 text-amber-300 border-amber-500/20"
                : "bg-rose-500/10 text-rose-400 border-rose-500/20"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                deviceStatus === "online"
                  ? "bg-emerald-400 animate-pulse"
                  : deviceStatus === "warning"
                  ? "bg-amber-400"
                  : "bg-rose-400"
              }`}
            />
            <span>
              {deviceStatus === "online"
                ? "Online"
                : deviceStatus === "warning"
                ? "Warning"
                : "Offline"}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => onDelete(e, dev)}
            title={`Unregister this ${isActuator ? "actuator" : "sensor module"}`}
            className="p-1.5 rounded-lg text-[#6E6E73] hover:text-rose-400 hover:bg-rose-500/10 transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isActuator ? (
        <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-[#202026]">
          <div className="bg-[#18181D] rounded-xl p-3 text-center">
            <span className="text-xs text-[#8E8E93] font-medium block">Actuator Type</span>
            <span className="text-base font-bold text-cyan-300 capitalize">
              {actuatorMeta.actuatorType}
            </span>
          </div>
          <div className="bg-[#18181D] rounded-xl p-3 text-center">
            <span className="text-xs text-[#8E8E93] font-medium block">Sub-Node ID</span>
            <span className="text-base font-bold font-mono text-amber-300">
              {actuatorMeta.subNodeId || "Unmapped"}
            </span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-[#202026]">
          <div className="bg-[#18181D] rounded-xl p-3 text-center">
            <span className="text-xs text-[#8E8E93] font-medium block">Temp</span>
            <span className="text-lg font-bold text-emerald-400">
              {typeof r?.temperature === "number" ? `${r.temperature.toFixed(1)}°C` : "--"}
            </span>
          </div>
          <div className="bg-[#18181D] rounded-xl p-3 text-center">
            <span className="text-xs text-[#8E8E93] font-medium block">Humidity</span>
            <span className="text-lg font-bold text-cyan-400">
              {typeof r?.humidity === "number" ? `${r.humidity.toFixed(1)}%` : "--"}
            </span>
          </div>
          <div className="bg-[#18181D] rounded-xl p-3 text-center">
            <span className="text-xs text-[#8E8E93] font-medium block">Soil</span>
            <span className="text-lg font-bold text-purple-400">
              {typeof r?.soilMoisture === "number" ? `${r.soilMoisture.toFixed(1)}%` : "--"}
            </span>
          </div>
          <div className="bg-[#18181D] rounded-xl p-3 text-center">
            <span className="text-xs text-[#8E8E93] font-medium block">Light</span>
            <span className="text-lg font-bold text-amber-400">
              {typeof r?.light === "number" ? `${r.light.toFixed(0)} lx` : "--"}
            </span>
          </div>
        </div>
      )}

      {(dev.greenhouseId || activeGreenhouseId) && (
        <div className="flex justify-end mt-3">
          <Link
            href={`/analytics/${encodeURIComponent(dev.greenhouseId || activeGreenhouseId)}${
              isActuator ? "" : `?deviceId=${encodeURIComponent(dev.deviceId)}`
            }`}
            onClick={(event) => event.stopPropagation()}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              isActuator
                ? "border-cyan-500/25 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20"
                : "border-emerald-500/25 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Analytics
          </Link>
        </div>
      )}

      <div className="bg-[#0B0B0E] border border-[#24242C] rounded-xl p-2.5 my-3 flex items-center justify-between gap-2">
        <div className="overflow-hidden">
          <span className="text-xs uppercase font-bold text-[#8E8E93] tracking-wider block">
            Provisioning UUID
          </span>
          <span
            className={`text-xs font-mono font-bold select-all break-all ${
              isActuator ? "text-cyan-300" : "text-emerald-400"
            }`}
          >
            {dev.deviceId}
          </span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCopyUuid(dev.deviceId);
          }}
          title="Copy UUID to paste into ESP captive portal"
          className="px-2.5 py-1.5 bg-[#1C1C22] hover:bg-emerald-500 hover:text-white text-[#C7C7CC] rounded-lg border border-[#303038] text-xs font-semibold shrink-0 transition flex items-center space-x-1"
        >
          {copiedDeviceId === dev.deviceId ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-300" />
              <span className="text-emerald-300 font-bold">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy UUID</span>
            </>
          )}
        </button>
      </div>

      <div className="mt-2.5 flex items-center justify-between text-xs text-[#6E6E73] pt-2 border-t border-[#1C1C22]">
        <span className="flex items-center space-x-1.5 truncate max-w-[200px]">
          <Wifi className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="truncate">{r?.wifiSsid || dev.wifiSsid || "Wi-Fi Ready"}</span>
        </span>
        <span className={`${isActuator ? "text-cyan-400" : "text-emerald-400"} hover:underline font-medium`}>
          {isFocused ? "Selected" : "Click to Select"}
        </span>
      </div>
    </div>
  );
}
