"use client";

import React from "react";
import Link from "next/link";
import { Activity } from "lucide-react";
import type { Device, Greenhouse } from "@/lib/api";
import { getModuleCategory } from "@/lib/deviceMeta";

interface GreenhouseSelectorViewProps {
  greenhouses: Greenhouse[];
  allDevices: Device[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectGreenhouse: (greenhouse: Greenhouse) => void;
}

export default function GreenhouseSelectorView({
  greenhouses,
  allDevices,
  isLoading,
  error,
  onRetry,
  onSelectGreenhouse,
}: GreenhouseSelectorViewProps) {
  return (
    <div className="space-y-6 py-2">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-emerald-400">Modules</p>
        <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-white">Choose a Greenhouse</h2>
        <p className="mt-2 text-sm text-[#8E8E93]">
          Select a greenhouse to view its sensors and actuators.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-48 rounded-2xl bg-[#141417] border border-[#282830] animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-rose-500/30 bg-[#141417] p-10 text-center">
          <h3 className="text-base font-semibold text-rose-300">Could Not Load Greenhouses</h3>
          <p className="mt-2 text-sm text-[#A1A1A6]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 transition"
          >
            Retry
          </button>
        </div>
      ) : greenhouses.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {greenhouses.map((greenhouse) => {
            const greenhouseModules = allDevices.filter(
              (device) => device.greenhouseId === greenhouse.greenhouseId
            );
            const sensorCount = greenhouseModules.filter(
              (device) => getModuleCategory(device) === "sensor"
            ).length;
            const actuatorCount = greenhouseModules.length - sensorCount;

            return (
              <button
                key={greenhouse.greenhouseId}
                type="button"
                onClick={() => onSelectGreenhouse(greenhouse)}
                className="text-left bg-[#141417] border border-[#282830] hover:border-emerald-500/50 rounded-2xl p-6 transition-all hover:shadow-xl hover:shadow-emerald-500/10"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      {greenhouse.companyName}
                    </span>
                    <h3 className="mt-1 text-xl font-bold text-white">{greenhouse.name}</h3>
                    <p className="mt-1 text-sm text-[#8E8E93]">{greenhouse.companyLocation}</p>
                  </div>
                  <Activity className="w-5 h-5 text-emerald-400 shrink-0" />
                </div>
                <p className="mt-4 text-sm text-[#A1A1A6]">
                  Crop: <span className="font-medium text-white">{greenhouse.plant}</span>
                </p>
                <div className="mt-5 flex items-center gap-4 border-t border-[#282830] pt-4 text-xs">
                  <span className="text-emerald-300">{sensorCount} Sensors</span>
                  <span className="text-cyan-300">{actuatorCount} Actuators</span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#282830] bg-[#141417] p-10 text-center">
          <h3 className="text-base font-semibold text-white">No Greenhouses Registered</h3>
          <p className="mt-2 text-sm text-[#8E8E93]">Register a greenhouse before managing its modules.</p>
          <Link
            href="/registers"
            className="mt-5 inline-flex rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 transition"
          >
            Register Greenhouse
          </Link>
        </div>
      )}
    </div>
  );
}
