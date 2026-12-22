"use client";

import { useEffect, useRef, useState } from "react";
import { getWebSocketUrl } from "@/lib/http";

export type SocketStatus = "connecting" | "open" | "reconnecting" | "closed";

export interface TelemetrySocketMessage {
  type?: string;
  event?: string;
  data?: unknown;
  timestamp?: string;
}

export interface UseTelemetrySocketOptions {
  enabled: boolean;
  onMessage: (msg: TelemetrySocketMessage) => void;
  minBackoffMs?: number;
  maxBackoffMs?: number;
}

/**
 * Pure helper computing bounded exponential backoff delay for WebSocket reconnects.
 */
export function computeReconnectDelay(
  attempt: number,
  minBackoffMs = 1000,
  maxBackoffMs = 30000
): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  return Math.min(maxBackoffMs, minBackoffMs * Math.pow(2, safeAttempt));
}

/**
 * Manages a single WebSocket connection to /ws with bounded exponential backoff and clean teardown.
 */
export function useTelemetrySocket({
  enabled,
  onMessage,
  minBackoffMs = 1000,
  maxBackoffMs = 30000,
}: UseTelemetrySocketOptions): {
  status: SocketStatus;
  reconnectAttempt: number;
} {
  const [status, setStatus] = useState<SocketStatus>(enabled ? "connecting" : "closed");
  const [reconnectAttempt, setReconnectAttempt] = useState(0);

  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  useEffect(() => {
    if (!enabled) {
      setStatus("closed");
      setReconnectAttempt(0);
      return;
    }

    let isDisposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const connect = () => {
      if (isDisposed) return;
      setStatus(attempt === 0 ? "connecting" : "reconnecting");

      try {
        ws = new WebSocket(getWebSocketUrl());
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (isDisposed) return;
        attempt = 0;
        setReconnectAttempt(0);
        setStatus("open");
      };

      ws.onmessage = (event) => {
        if (isDisposed) return;
        try {
          const parsed = JSON.parse(event.data) as TelemetrySocketMessage;
          onMessageRef.current(parsed);
        } catch {
          // Ignore non-JSON frames
        }
      };

      ws.onerror = () => {
        // onclose handles reconnection
      };

      ws.onclose = () => {
        if (isDisposed) return;
        scheduleReconnect();
      };
    };

    const scheduleReconnect = () => {
      if (isDisposed) return;
      const delay = computeReconnectDelay(attempt, minBackoffMs, maxBackoffMs);
      attempt += 1;
      setReconnectAttempt(attempt);
      setStatus("reconnecting");
      reconnectTimer = setTimeout(connect, delay);
    };

    connect();

    return () => {
      isDisposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
    };
  }, [enabled, minBackoffMs, maxBackoffMs]);

  return { status, reconnectAttempt };
}
