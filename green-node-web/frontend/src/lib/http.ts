export const DEFAULT_API_URL =
  process.env.NEXT_PUBLIC_API_URL || "https://blue-circle.onrender.com";

export function getBackendUrl(): string {
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem("green_node_api_url");
    if (saved) return saved.replace(/\/+$/, "");
  }
  return DEFAULT_API_URL.replace(/\/+$/, "");
}

export function setBackendUrl(url: string): void {
  if (typeof window !== "undefined") {
    localStorage.setItem("green_node_api_url", url.replace(/\/+$/, ""));
  }
}

export function getWebSocketUrl(): string {
  const backend = getBackendUrl();
  try {
    const u = new URL(backend);
    const wsProto = u.protocol === "https:" ? "wss:" : "ws:";
    return `${wsProto}//${u.host}/ws`;
  } catch {
    return "ws://localhost:4000/ws";
  }
}

/**
 * Structured HTTP error returned by the unified frontend request client.
 */
export class ApiError extends Error {
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  timeoutMs?: number;
}

/**
 * Executes a typed JSON HTTP request against the configured Green Node backend.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, timeoutMs = 15000, headers, signal, ...rest } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const normalizedHeaders: Record<string, string> = {
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  try {
    const res = await fetch(`${getBackendUrl()}${path}`, {
      ...rest,
      headers: normalizedHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const msg =
        (json && typeof json.error === "string" && json.error) ||
        `Request failed with status ${res.status}`;
      throw new ApiError(msg, res.status, json?.details);
    }

    return json as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new ApiError("Request timed out", 408);
    }
    throw new ApiError(
      err instanceof Error ? err.message : "Network request failed",
      0
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}
