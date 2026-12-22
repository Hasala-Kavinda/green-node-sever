const KEEP_ALIVE_INTERVAL_MS = 10 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10 * 1000;

export function startRenderKeepAlive(externalUrl: string | undefined): (() => void) | null {
  if (!externalUrl) {
    return null;
  }

  const keepAliveUrl = new URL('/api/keep-alive', externalUrl);

  const ping = async () => {
    try {
      const response = await fetch(keepAliveUrl, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });

      if (!response.ok) {
        console.error(`Render keep-alive ping failed with HTTP ${response.status}`);
      }
    } catch (error) {
      console.error('Render keep-alive ping failed:', error);
    }
  };

  const interval = setInterval(() => {
    void ping();
  }, KEEP_ALIVE_INTERVAL_MS);

  return () => clearInterval(interval);
}
