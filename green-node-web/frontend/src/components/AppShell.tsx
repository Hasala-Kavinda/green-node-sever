"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, Settings, XCircle } from "lucide-react";
import type { SocketStatus } from "@/hooks/useTelemetrySocket";

interface AppShellProps {
  children: React.ReactNode;
  socketStatus?: SocketStatus;
  feedbackMsg?: { type: "success" | "error"; text: string } | null;
}

const NAV_ITEMS = [
  { href: "/", label: "Modules" },
  { href: "/analytics", label: "Analytics" },
  { href: "/registers", label: "New Registers" },
];

export default function AppShell({
  children,
  socketStatus,
  feedbackMsg,
}: AppShellProps) {
  const pathname = usePathname();

  const statusMeta =
    socketStatus === "open"
      ? { dot: "bg-emerald-400 animate-pulse", text: "Live", pill: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" }
      : socketStatus === "reconnecting" || socketStatus === "connecting"
      ? { dot: "bg-amber-400 animate-pulse", text: "Syncing", pill: "border-amber-500/30 bg-amber-500/10 text-amber-300" }
      : socketStatus === "closed"
      ? { dot: "bg-zinc-500", text: "Offline", pill: "border-white/10 bg-white/[0.04] text-[#8E8E93]" }
      : null;

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#F5F5F7] flex flex-col font-sans">
      {feedbackMsg && (
        <div
          className={`fixed top-5 right-5 z-50 bg-[#141417] border px-4 py-2.5 rounded-xl text-xs font-medium shadow-2xl flex items-center space-x-2 animate-in fade-in duration-200 ${
            feedbackMsg.type === "error"
              ? "border-rose-500/40 text-rose-400"
              : "border-[#282830] text-emerald-400"
          }`}
        >
          {feedbackMsg.type === "error" ? (
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      <header className="sticky top-0 z-30 px-4 sm:px-6 pt-3 pb-1 pointer-events-none">
        <div className="pointer-events-auto max-w-7xl mx-auto rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.07] to-white/[0.02] bg-[#0E0E12]/65 backdrop-blur-2xl shadow-[0_12px_40px_rgba(0,0,0,0.5)] ring-1 ring-inset ring-white/[0.06] px-5 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link href="/" className="text-base sm:text-lg font-semibold tracking-tight text-white">
                Green Node
              </Link>
              {statusMeta && (
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.pill}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                  {statusMeta.text}
                </span>
              )}
            </div>

            <nav className="flex items-center gap-5 sm:gap-7">
              {NAV_ITEMS.map((item) => {
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`group relative py-1.5 text-sm transition-colors ${
                      isActive
                        ? "font-bold text-white"
                        : "font-medium text-[#8E8E93] hover:text-white"
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive ? (
                      <span className="absolute inset-x-0 -bottom-1 h-[2px] rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 shadow-[0_0_12px_rgba(52,211,153,0.75)]" />
                    ) : (
                      <span className="absolute inset-x-0 -bottom-1 h-[2px] rounded-full bg-white/30 scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-left" />
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center">
              <Link
                href="/settings"
                title="Settings & Controls"
                className="p-2 text-[#A1A1A6] hover:text-white rounded-xl hover:bg-white/[0.06] transition flex items-center justify-center"
              >
                <Settings className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8 space-y-8">
        {children}
      </main>

      <footer className="border-t border-[#202026] bg-[#0A0A0C] py-5 px-6 text-center text-xs text-[#52525A]">
        Green Node IoT Monitoring Hub • Company &amp; Greenhouse Cluster Architecture
      </footer>
    </div>
  );
}
