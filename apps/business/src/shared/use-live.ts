import {
  LIVE_EVENT_READY,
  LIVE_EVENT_SIGNAL,
  NATIVE_APP_HEADER,
  nativeAppHeader,
} from '@mela/contracts';
import { fetch } from 'expo/fetch';
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { API_URL } from '../lib/config';

import { readServerEvents } from './server-events';
import { auth, IDENTITY } from './session';

/** Whether what's on screen is following the organisation as it changes. */
export type LiveState = 'connecting' | 'live' | 'offline';

/** After the stream ends or is refused, doubling up to five minutes, as the dashboard waits. */
const RETRY_MIN_MS = 5_000;
const RETRY_MAX_MS = 5 * 60_000;

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);

    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

type Listen = {
  organizationId: string;
  signal: AbortSignal;
  onState: (state: LiveState) => void;
  onChange: () => void;
};

/**
 * One stream, from opening to its end, which the API brings after five minutes (doc 08). Whether
 * it was ever live: one that ends before its first `ready` counts as refused.
 */
async function listenOnce({ organizationId, signal, onState, onChange }: Listen): Promise<boolean> {
  const response = await fetch(`${API_URL}/v1/organizations/${organizationId}/live`, {
    headers: {
      accept: 'text/event-stream',
      cookie: await auth.getCookie(),
      [NATIVE_APP_HEADER]: nativeAppHeader(IDENTITY),
    },
    signal,
  });

  if (!response.ok || response.body === null) {
    return false;
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let wasLive = false;

  for (;;) {
    const { done, value } = await reader.read();

    if (done) {
      return wasLive;
    }

    const { events, rest } = readServerEvents(buffer + value);

    buffer = rest;

    for (const { event } of events) {
      if (event === LIVE_EVENT_READY) {
        wasLive = true;
        onState('live');
        // A first ready, or one after missed signals: either way, read again (decision 228).
        onChange();
      } else if (event === LIVE_EVENT_SIGNAL) {
        onChange();
      }
    }
  }
}

/**
 * Follows an organisation's live stream while `isOn` (doc 08, "Live updates"; decisions 225 to
 * 231): the API says something changed, never what, and `onChange` reads the screen again. It
 * reconnects as the API ends each stream, and waits longer each time it's refused or unreachable.
 * Push carries the news while the app is closed (decision 1001).
 */
export function useLive(organizationId: string | null, isOn: boolean, onChange: () => void) {
  const [state, setState] = useState<LiveState>('connecting');
  const changed = useEffectEvent(onChange);

  useEffect(() => {
    if (organizationId === null || !isOn) {
      return;
    }

    const stop = new AbortController();
    // Read afresh after each wait, as the screen may have gone while it waited.
    const isStopped = () => stop.signal.aborted;

    void (async () => {
      let retryMs = RETRY_MIN_MS;

      while (!isStopped()) {
        setState('connecting');

        const wasLive = await listenOnce({
          organizationId,
          signal: stop.signal,
          onState: setState,
          onChange: changed,
        }).catch(() => false);

        if (isStopped()) {
          return;
        }

        // A stream that ran its five minutes comes back at once; a failure waits, and longer.
        if (wasLive) {
          retryMs = RETRY_MIN_MS;
          continue;
        }

        setState('offline');
        await pause(retryMs, stop.signal);
        retryMs = Math.min(retryMs * 2, RETRY_MAX_MS);
      }
    })();

    return () => {
      stop.abort();
    };
  }, [organizationId, isOn]);

  return isOn ? state : 'offline';
}

/** Whether the app is in front, so a stream isn't held open from the background. */
export function useIsAppActive(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const subscription = AppState.addEventListener('change', onChange);

      return () => {
        subscription.remove();
      };
    },
    () => AppState.currentState === 'active',
  );
}
