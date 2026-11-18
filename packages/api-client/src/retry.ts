/** How long a failed read waits before its one retry. */
export const RETRY_DELAY_MS = 300;

/** What a proxy answers while the API behind it restarts or wakes from a cold start. */
const PROXY_STATUSES = new Set([502, 503]);

const READS = new Set(['GET', 'HEAD']);

const isCancelled = (error: unknown) =>
  error instanceof DOMException && (error.name === 'AbortError' || error.name === 'TimeoutError');

const pause = () =>
  new Promise((resolve) => {
    setTimeout(resolve, RETRY_DELAY_MS);
  });

/**
 * Reads once more after a dropped connection or a proxy's 502 or 503, so one blip on a cold API
 * doesn't take a whole page down (UX-13). Writes never repeat, and neither does a read that was
 * cancelled or timed out, or one the API itself answered.
 */
export function retryOnce(fetch: typeof globalThis.fetch): typeof globalThis.fetch {
  return async (input, init) => {
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');

    if (!READS.has(method.toUpperCase())) {
      return fetch(input, init);
    }

    const again = input instanceof Request ? input.clone() : input;

    try {
      const response = await fetch(input, init);

      if (!PROXY_STATUSES.has(response.status)) {
        return response;
      }
    } catch (error) {
      if (isCancelled(error)) {
        throw error;
      }
    }

    await pause();

    return fetch(again, init);
  };
}
