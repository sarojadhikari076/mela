import type { MessageEvent } from '@nestjs/common';
import {
  LIVE_EVENT_READY,
  LIVE_EVENT_SIGNAL,
  LIVE_TOPIC_ABILITY,
  roleCan,
  type LiveSignal,
  type OrganizationRole,
} from '@ticketpulse/contracts';
import { Observable } from 'rxjs';

import type { LiveListener } from './live-hub.js';

/**
 * An on-sale can hold 200 places a second. Gathering a second's signals into one message keeps
 * each dashboard to one refresh a second at most, however busy the event.
 */
export const LIVE_BATCH_MS = 1_000;
/** Under the 30 to 60 seconds after which proxies and load balancers drop a quiet connection. */
export const LIVE_HEARTBEAT_MS = 25_000;
/**
 * Streams end after this, and the browser reconnects through the guard. A member who was
 * removed or changed role stops hearing within this long. See doc 14.
 */
export const LIVE_MAX_AGE_MS = 5 * 60_000;
/** The browser waits this long before reconnecting. */
export const LIVE_RETRY_MS = 3_000;

export type LiveAudience = {
  role: OrganizationRole;
  /** Null means every event in the organisation, as in `TenantContext.eventScope`. */
  eventScope: readonly string[] | null;
};

export function canHear({ role, eventScope }: LiveAudience, { topic, eventId }: LiveSignal) {
  if (!roleCan(role, ...LIVE_TOPIC_ABILITY[topic])) {
    return false;
  }

  // Door staff limited to some events hear nothing about the organisation as a whole.
  return eventScope === null || (eventId !== null && eventScope.includes(eventId));
}

/** `listen` subscribes to the organisation and returns the way to stop. */
export function liveStream(
  audience: LiveAudience,
  listen: (listener: LiveListener) => () => void,
): Observable<MessageEvent> {
  return new Observable<MessageEvent>((subscriber) => {
    const pending = new Map<string, LiveSignal>();
    let batchTimer: ReturnType<typeof setTimeout> | undefined;

    const flush = () => {
      batchTimer = undefined;
      subscriber.next({ type: LIVE_EVENT_SIGNAL, data: [...pending.values()] });
      pending.clear();
    };

    // Headers only go once something is written, so this opens the stream straight away.
    subscriber.next({ type: LIVE_EVENT_READY, data: { resync: false }, retry: LIVE_RETRY_MS });

    const stopListening = listen((signals) => {
      if (signals === null) {
        subscriber.next({ type: LIVE_EVENT_READY, data: { resync: true } });
        return;
      }

      for (const signal of signals) {
        if (canHear(audience, signal)) {
          pending.set(`${signal.topic}:${signal.eventId ?? ''}`, signal);
        }
      }

      if (pending.size > 0 && !batchTimer) {
        batchTimer = setTimeout(flush, LIVE_BATCH_MS);
      }
    });

    const heartbeat = setInterval(() => {
      subscriber.next({ type: 'ping', data: '' });
    }, LIVE_HEARTBEAT_MS);
    const maxAge = setTimeout(() => {
      subscriber.complete();
    }, LIVE_MAX_AGE_MS);

    return () => {
      stopListening();
      clearTimeout(batchTimer);
      clearInterval(heartbeat);
      clearTimeout(maxAge);
    };
  });
}
