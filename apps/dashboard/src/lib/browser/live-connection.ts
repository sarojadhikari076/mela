import {
  LIVE_EVENT_READY,
  LIVE_EVENT_SIGNAL,
  liveSignalSchema,
  type LiveSignal,
} from '@ticketpulse/contracts';

export type LiveStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';

export type LiveMessage =
  | { kind: 'signals'; signals: LiveSignal[] }
  /** Something may have been missed, so every screen should read again. */
  | { kind: 'resync' }
  | { kind: 'status'; status: LiveStatus };

type ChannelMessage = LiveMessage | { kind: 'hello' };

const batchSchema = liveSignalSchema.array();
/** After the server refuses or goes away, so a signed-out tab or a restart doesn't hammer it. */
const RETRY_MIN_MS = 5_000;
const RETRY_MAX_MS = 5 * 60_000;

function parse(data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    return undefined;
  }
}

function readyIsResync(data: string): boolean {
  return (parse(data) as { resync?: unknown } | undefined)?.resync === true;
}

/**
 * Browsers allow six connections to one host over HTTP/1.1, so a stream per tab would starve the
 * rest after a few tabs. One tab holds a Web Lock and the stream, and passes what it hears to the
 * others over a BroadcastChannel. When it closes, the next tab takes the lock and reconnects.
 */
export function connectLive(
  url: string,
  organizationId: string,
  onMessage: (message: LiveMessage) => void,
): () => void {
  const name = `ticketpulse-live:${organizationId}`;
  const stop = new AbortController();
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(name) : null;
  let status: LiveStatus = 'connecting';
  let isLeader = false;

  const emit = (message: LiveMessage) => {
    if (message.kind === 'status') {
      status = message.status;
    }

    onMessage(message);
    channel?.postMessage(message);
  };

  channel?.addEventListener('message', ({ data }: MessageEvent<ChannelMessage>) => {
    if (data.kind === 'hello') {
      if (isLeader) {
        channel.postMessage({ kind: 'status', status } satisfies LiveMessage);
      }
    } else {
      onMessage(data);
    }
  });

  /** Holds the stream until this tab closes or the organisation changes. */
  async function lead(tookOver: boolean): Promise<void> {
    isLeader = true;
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let retryMs = RETRY_MIN_MS;
    let hasBeenReady = false;

    const open = () => {
      emit({ kind: 'status', status: hasBeenReady ? 'reconnecting' : 'connecting' });
      source = new EventSource(url, { withCredentials: true });

      source.addEventListener(LIVE_EVENT_READY, ({ data }: MessageEvent<string>) => {
        retryMs = RETRY_MIN_MS;
        emit({ kind: 'status', status: 'live' });

        // The first stream of a tab that has just taken over may have missed the last signals.
        if (hasBeenReady || tookOver || readyIsResync(data)) {
          emit({ kind: 'resync' });
        }

        hasBeenReady = true;
      });

      source.addEventListener(LIVE_EVENT_SIGNAL, ({ data }: MessageEvent<string>) => {
        const batch = batchSchema.safeParse(parse(data));

        if (batch.success && batch.data.length > 0) {
          emit({ kind: 'signals', signals: batch.data });
        }
      });

      source.addEventListener('error', () => {
        // The browser retries a dropped stream itself, but not one the server refused.
        if (source?.readyState === EventSource.CLOSED) {
          emit({ kind: 'status', status: 'offline' });
          retryTimer = setTimeout(open, retryMs);
          retryMs = Math.min(retryMs * 2, RETRY_MAX_MS);
        } else {
          emit({ kind: 'status', status: 'reconnecting' });
        }
      });
    };

    open();

    await new Promise<void>((resolve) => {
      stop.signal.addEventListener('abort', () => {
        resolve();
      });
    });

    clearTimeout(retryTimer);
    (source as EventSource | null)?.close();
  }

  if ('locks' in navigator) {
    void navigator.locks
      .request(name, { ifAvailable: true }, async (lock) => {
        if (lock) {
          await lead(false);
          return;
        }

        // Another tab holds the stream. Ask how it's going, then wait our turn.
        channel?.postMessage({ kind: 'hello' } satisfies ChannelMessage);
        await navigator.locks
          .request(name, { signal: stop.signal }, () => lead(true))
          .catch(() => undefined);
      })
      .catch(() => undefined);
  } else {
    void lead(false);
  }

  return () => {
    stop.abort();
    channel?.close();
  };
}
