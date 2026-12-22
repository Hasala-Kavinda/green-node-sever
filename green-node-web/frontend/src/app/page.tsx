"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useGreenhouseDashboard } from "@/hooks/useGreenhouseDashboard";
import AppShell from "@/components/AppShell";
import GreenhouseSelectorView from "@/components/dashboard/GreenhouseSelectorView";
import ModuleFleetSection from "@/components/dashboard/ModuleFleetSection";
import TelemetryActivityPanels from "@/components/dashboard/TelemetryActivityPanels";
import HubCommandPanel from "@/components/HubCommandPanel";
import SubNodePairingAndMap from "@/components/SubNodePairingAndMap";

export default function DashboardPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const dashboard = useGreenhouseDashboard(isAuthenticated);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading || !isAuthenticated) {
    return null;
  }

  if (!dashboard.hasConfirmedGreenhouse) {
    return (
      <AppShell socketStatus={dashboard.socketStatus} feedbackMsg={dashboard.feedbackMsg}>
        <GreenhouseSelectorView
          greenhouses={dashboard.greenhouses}
          allDevices={dashboard.allDevices}
          isLoading={dashboard.isLoadingGreenhouses}
          error={dashboard.greenhouseLoadError}
          onRetry={dashboard.loadHierarchy}
          onSelectGreenhouse={dashboard.handleSelectGreenhouse}
        />
      </AppShell>
    );
  }

  return (
    <AppShell socketStatus={dashboard.socketStatus} feedbackMsg={dashboard.feedbackMsg}>
      {dashboard.greenhouseDataError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
        >
          <span>{dashboard.greenhouseDataError}</span>
          <button
            type="button"
            onClick={() => dashboard.loadGreenhouseData(dashboard.activeGreenhouseId)}
            className="font-semibold underline underline-offset-2 hover:text-white"
          >
            Retry
          </button>
        </div>
      )}

      <ModuleFleetSection
        activeGreenhouseId={dashboard.activeGreenhouseId}
        activeGreenhouse={dashboard.activeGreenhouse}
        allDevices={dashboard.allDevices}
        greenhouseDevices={dashboard.greenhouseDevices}
        displayedModules={dashboard.displayedModules}
        isLoadingGreenhouseData={dashboard.isLoadingGreenhouseData}
        deviceViewFilter={dashboard.deviceViewFilter}
        moduleCategoryFilter={dashboard.moduleCategoryFilter}
        focusedDeviceId={dashboard.focusedDeviceId}
        focusedActuatorId={dashboard.focusedActuatorId}
        focusedLatestReading={dashboard.focusedLatestReading}
        copiedDeviceId={dashboard.copiedDeviceId}
        onCancelGreenhouse={dashboard.cancelGreenhouseLoad}
        onChangeCategoryFilter={dashboard.setModuleCategoryFilter}
        onChangeViewFilter={(filter) => {
          dashboard.setDeviceViewFilter(filter);
          if (typeof window !== "undefined") {
            localStorage.setItem("green_node_device_filter", filter);
          }
        }}
        onSelectModule={dashboard.handleSelectModule}
        onSelectActuator={dashboard.setFocusedActuatorId}
        onDeleteDevice={dashboard.handleDeleteDevice}
        onCopyUuid={dashboard.handleCopyUuid}
        onNotify={dashboard.notify}
        onCommandCreated={dashboard.handleCommandCreated}
      />

      <SubNodePairingAndMap
        devices={dashboard.greenhouseDevices}
        greenhouseName={dashboard.activeGreenhouse?.name}
        focusedDeviceId={dashboard.focusedDeviceId}
        liveCommandUpdate={dashboard.liveHubCmdUpdate}
        onNotify={dashboard.notify}
        onCommandCreated={dashboard.handleCommandCreated}
      />

      <HubCommandPanel
        liveCommandUpdate={dashboard.liveHubCmdUpdate}
        onNotify={dashboard.notify}
        onCleared={dashboard.clearHubCommandsState}
      />

      <TelemetryActivityPanels
        focusedSensorDevice={dashboard.focusedSensorDevice}
        activeGreenhouse={dashboard.activeGreenhouse}
        recentReadings={dashboard.recentReadings}
        activityEntries={dashboard.moduleActivityEntries}
        activityFilter={dashboard.activityFilter}
        onChangeActivityFilter={dashboard.setActivityFilter}
        onRefreshLogs={dashboard.loadLogs}
        onClearLogs={dashboard.handleClearLogs}
      />
    </AppShell>
  );
}
