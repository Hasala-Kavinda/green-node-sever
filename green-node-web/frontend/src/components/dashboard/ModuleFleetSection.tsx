"use client";

import React from "react";
import Link from "next/link";
import { Cpu, Plus, Power } from "lucide-react";
import type { Device, Greenhouse, HubCommandRecord, Reading } from "@/lib/api";
import { getActuatorMeta, getDeviceStatus, getModuleCategory } from "@/lib/deviceMeta";
import ModuleCard from "./ModuleCard";
import ActuatorQuickControls from "../ActuatorQuickControls";

interface ModuleFleetSectionProps {
  activeGreenhouseId: string;
  activeGreenhouse: Greenhouse | null;
  allDevices: Device[];
  greenhouseDevices: Device[];
  displayedModules: Device[];
  isLoadingGreenhouseData: boolean;
  deviceViewFilter: "all" | "current";
  moduleCategoryFilter: "all" | "sensor" | "actuator";
  focusedDeviceId: string | null;
  focusedActuatorId: string | null;
  focusedLatestReading: Reading | null;
  copiedDeviceId: string | null;
  onCancelGreenhouse: () => void;
  onChangeCategoryFilter: (cat: "all" | "sensor" | "actuator") => void;
  onChangeViewFilter: (filter: "all" | "current") => void;
  onSelectModule: (device: Device) => void;
  onSelectActuator: (deviceId: string) => void;
  onDeleteDevice: (e: React.MouseEvent, device: Device) => void;
  onCopyUuid: (uuid: string) => void;
  onNotify: (msg: { type: "success" | "error"; text: string }) => void;
  onCommandCreated: (record: HubCommandRecord) => void;
}

export default function ModuleFleetSection({
  activeGreenhouseId,
  activeGreenhouse,
  allDevices,
  greenhouseDevices,
  displayedModules,
  isLoadingGreenhouseData,
  deviceViewFilter,
  moduleCategoryFilter,
  focusedDeviceId,
  focusedActuatorId,
  focusedLatestReading,
  copiedDeviceId,
  onCancelGreenhouse,
  onChangeCategoryFilter,
  onChangeViewFilter,
  onSelectModule,
  onSelectActuator,
  onDeleteDevice,
  onCopyUuid,
  onNotify,
  onCommandCreated,
}: ModuleFleetSectionProps) {
  const sensorList = displayedModules.filter((d) => getModuleCategory(d) === "sensor");
  const actuatorList = displayedModules.filter((d) => getModuleCategory(d) === "actuator");
  const selectedSensor =
    sensorList.find((d) => d.deviceId === focusedDeviceId) || sensorList[0] || null;
  const selectedActuator =
    actuatorList.find((d) => d.deviceId === focusedActuatorId) || actuatorList[0] || null;

  const totalSensors = allDevices.filter((d) => getModuleCategory(d) === "sensor").length;
  const totalActuators = allDevices.filter((d) => getModuleCategory(d) === "actuator").length;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex flex-wrap items-center gap-2.5">
          <Cpu className="w-6 h-6 text-emerald-400" />
          <span>Registered Modules</span>
          <span className="text-sm px-3 py-1 rounded-full font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            {totalSensors} Sensor{totalSensors !== 1 ? "s" : ""}
          </span>
          <span className="text-sm px-3 py-1 rounded-full font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
            {totalActuators} Actuator{totalActuators !== 1 ? "s" : ""}
          </span>
        </h3>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2">
            <span className="text-xs font-medium text-[#A1A1A6]">Greenhouse</span>
            <span className="text-sm font-semibold text-emerald-300">
              {activeGreenhouse?.name || "Selected Greenhouse"}
            </span>
          </div>
          <button
            type="button"
            onClick={onCancelGreenhouse}
            className="px-3.5 py-2 rounded-xl border border-[#282830] bg-[#141417] text-sm font-medium text-[#A1A1A6] hover:text-white transition"
          >
            Change Greenhouse
          </button>

          <div className="flex items-center bg-[#141417] border border-[#282830] rounded-xl p-1 text-sm">
            {(["all", "sensor", "actuator"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onChangeCategoryFilter(cat)}
                className={`px-3.5 py-2 rounded-lg font-medium transition ${
                  moduleCategoryFilter === cat
                    ? cat === "sensor"
                      ? "bg-emerald-500 text-white shadow-sm"
                      : cat === "actuator"
                      ? "bg-cyan-500 text-white shadow-sm"
                      : "bg-[#282832] text-white shadow-sm"
                    : "text-[#A1A1A6] hover:text-white"
                }`}
              >
                {cat === "all" ? "All" : cat === "sensor" ? "Sensors" : "Actuators"}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-[#141417] border border-[#282830] rounded-xl p-1 text-sm">
            <button
              type="button"
              disabled={!activeGreenhouseId}
              onClick={() => onChangeViewFilter("all")}
              className={`px-3.5 py-2 rounded-lg font-medium transition ${
                deviceViewFilter === "all"
                  ? "bg-emerald-500 text-white shadow-sm"
                  : "text-[#A1A1A6] hover:text-white"
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              All Registered ({allDevices.length})
            </button>
            <button
              type="button"
              onClick={() => onChangeViewFilter("current")}
              className={`px-3.5 py-2 rounded-lg font-medium transition ${
                deviceViewFilter === "current"
                  ? "bg-emerald-500 text-white shadow-sm"
                  : "text-[#A1A1A6] hover:text-white"
              }`}
            >
              {activeGreenhouse?.name || "This Greenhouse"} ({greenhouseDevices.length})
            </button>
          </div>

          <Link
            href="/registers?tab=module"
            className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white rounded-xl text-sm font-semibold shadow-md shadow-emerald-500/20 transition flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Register Module</span>
          </Link>
        </div>
      </div>

      {deviceViewFilter === "current" &&
        !isLoadingGreenhouseData &&
        greenhouseDevices.length === 0 &&
        allDevices.length > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-2.5 text-xs text-amber-300 flex items-center justify-between">
            <span>
              No modules assigned to <strong>{activeGreenhouse?.name}</strong> yet, but{" "}
              <strong>{allDevices.length}</strong> module(s) are registered in other greenhouses.
            </span>
            <button
              type="button"
              onClick={() => onChangeViewFilter("all")}
              className="underline hover:text-white font-medium ml-2"
            >
              View all {allDevices.length} modules
            </button>
          </div>
        )}

      {!activeGreenhouseId ? (
        <div className="bg-[#141417] border border-[#282830] rounded-2xl p-12 text-center">
          <Cpu className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
          <h4 className="text-sm font-semibold text-white">Select a Greenhouse First</h4>
          <p className="text-xs text-[#8E8E93] max-w-md mx-auto mt-1">
            Choose a greenhouse above to view its registered sensors and actuators.
          </p>
        </div>
      ) : isLoadingGreenhouseData && displayedModules.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-52 rounded-2xl bg-[#141417] border border-[#282830] animate-pulse"
            />
          ))}
        </div>
      ) : displayedModules.length === 0 ? (
        <div className="bg-[#141417] border border-[#282830] rounded-2xl p-12 text-center">
          <Cpu className="w-12 h-12 text-[#3E3E48] mx-auto mb-3" />
          <h4 className="text-sm font-semibold text-white">No Modules Registered Here</h4>
          <p className="text-xs text-[#8E8E93] max-w-md mx-auto mt-1 mb-4">
            Register a sensor module or actuator to generate its unique UUID. Copy that UUID and
            paste it into the ESP32 Onboard Captive Portal (GreenNode-Setup).
          </p>
          <Link
            href="/registers?tab=module"
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded-xl text-sm font-medium shadow-md shadow-emerald-500/20 transition inline-flex items-center space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>Register Module</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {moduleCategoryFilter !== "actuator" && (
            <div className="space-y-4">
              <div className="flex items-center space-x-2 text-sm font-semibold text-emerald-400 uppercase tracking-wider">
                <Cpu className="w-4 h-4" />
                <span>Sensor Module Registrations ({sensorList.length})</span>
              </div>
              {sensorList.length === 0 ? (
                <div className="bg-[#141417] border border-[#282830] rounded-2xl p-8 text-center">
                  <p className="text-sm text-[#8E8E93]">No sensor modules registered in this view.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-4 bg-[#141417] border border-[#282830] rounded-2xl p-3 space-y-2 max-h-[560px] overflow-y-auto">
                    {sensorList.map((dev) => (
                      <button
                        key={dev.deviceId}
                        type="button"
                        onClick={() => onSelectModule(dev)}
                        className={`w-full flex items-center justify-between gap-2 text-left px-4 py-3 rounded-xl text-base font-medium transition border ${
                          selectedSensor?.deviceId === dev.deviceId
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                            : "bg-[#18181D] text-white border-transparent hover:border-[#3E3E48] hover:bg-[#1E1E25]"
                        }`}
                      >
                        <span className="truncate">{dev.name}</span>
                        <span
                          title={getDeviceStatus(dev)}
                          aria-label={getDeviceStatus(dev)}
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            getDeviceStatus(dev) === "online"
                              ? "bg-emerald-400"
                              : getDeviceStatus(dev) === "warning"
                              ? "bg-amber-400"
                              : "bg-rose-500"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="lg:col-span-8">
                    {selectedSensor && (
                      <ModuleCard
                        device={selectedSensor}
                        isFocused={true}
                        fallbackReading={focusedLatestReading}
                        activeGreenhouseId={activeGreenhouseId}
                        activeGreenhouseName={activeGreenhouse?.name}
                        deviceViewFilter={deviceViewFilter}
                        copiedDeviceId={copiedDeviceId}
                        onSelect={onSelectModule}
                        onDelete={onDeleteDevice}
                        onCopyUuid={onCopyUuid}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {moduleCategoryFilter !== "sensor" && (
            <div className="space-y-4">
              <div className="flex items-center space-x-2 text-sm font-semibold text-cyan-300 uppercase tracking-wider">
                <Power className="w-4 h-4" />
                <span>Actuator Registrations ({actuatorList.length})</span>
              </div>
              {actuatorList.length === 0 ? (
                <div className="bg-[#141417] border border-[#282830] rounded-2xl p-8 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400">
                      <Power className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">No Actuators Registered</p>
                      <p className="text-xs text-[#8E8E93]">
                        Register an actuator module in New Registers to see and manage it here.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/registers?tab=module&category=actuator"
                    className="px-4 py-2 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 rounded-xl text-sm font-semibold transition inline-flex items-center space-x-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Register Actuator</span>
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-4 bg-[#141417] border border-[#282830] rounded-2xl p-3 space-y-2 max-h-[560px] overflow-y-auto">
                    {actuatorList.map((dev) => (
                      <button
                        key={dev.deviceId}
                        type="button"
                        onClick={() => onSelectActuator(dev.deviceId)}
                        className={`w-full flex items-center justify-between gap-2 text-left px-4 py-3 rounded-xl text-base font-medium transition border ${
                          selectedActuator?.deviceId === dev.deviceId
                            ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/40"
                            : "bg-[#18181D] text-white border-transparent hover:border-[#3E3E48] hover:bg-[#1E1E25]"
                        }`}
                      >
                        <span className="truncate">{dev.name}</span>
                        <span
                          title={getDeviceStatus(dev)}
                          aria-label={getDeviceStatus(dev)}
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            getDeviceStatus(dev) === "online"
                              ? "bg-emerald-400"
                              : getDeviceStatus(dev) === "warning"
                              ? "bg-amber-400"
                              : "bg-rose-500"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="lg:col-span-4">
                    {selectedActuator && (
                      <ModuleCard
                        device={selectedActuator}
                        isFocused={true}
                        activeGreenhouseId={activeGreenhouseId}
                        activeGreenhouseName={activeGreenhouse?.name}
                        deviceViewFilter={deviceViewFilter}
                        copiedDeviceId={copiedDeviceId}
                        onSelect={onSelectModule}
                        onDelete={onDeleteDevice}
                        onCopyUuid={onCopyUuid}
                      />
                    )}
                  </div>
                  <div className="lg:col-span-4">
                    {selectedActuator && (
                      <ActuatorQuickControls
                        defaultSubNodeId={getActuatorMeta(selectedActuator).subNodeId}
                        onNotify={onNotify}
                        onCommandCreated={onCommandCreated}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
