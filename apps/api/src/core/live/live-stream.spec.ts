import type { MessageEvent } from '@nestjs/common';
import type { LiveSignal } from '@ticketpulse/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LiveListener } from './live-hub.js';
import {
  canHear,
  LIVE_BATCH_MS,
  LIVE_HEARTBEAT_MS,
  LIVE_MAX_AGE_MS,
  liveStream,
  type LiveAudience,
} from './live-stream.js';

const EVENT = '0190a1b2-0000-7000-8000-000000000001';
const OTHER = '0190a1b2-0000-7000-8000-000000000002';

function open(audience: LiveAudience = { role: 'owner', eventScope: null }) {
  let listener: LiveListener = () => undefined;
  const stop = vi.fn();
  const messages: MessageEvent[] = [];
  let completed = false;
  const subscription = liveStream(audience, (next) => {
    listener = next;
    return stop;
  }).subscribe({
    next: (message) => messages.push(message),
    complete: () => {
      completed = true;
    },
  });

  return {
    messages,
    stop,
    subscription,
    isCompleted: () => completed,
    send: (signals: LiveSignal[] | null) => {
      listener(signals);
    },
    signals: () => messages.filter(({ type }) => type === 'signal').map(({ data }) => data),
  };
}

describe('who hears a signal', () => {
  it('follows the roles that can read the same thing', () => {
    expect(
      canHear({ role: 'finance', eventScope: null }, { topic: 'orders', eventId: EVENT }),
    ).toBe(true);
    expect(
      canHear({ role: 'finance', eventScope: null }, { topic: 'checkin', eventId: EVENT }),
    ).toBe(false);
    expect(
      canHear({ role: 'door_staff', eventScope: null }, { topic: 'inventory', eventId: EVENT }),
    ).toBe(false);
  });

  it('keeps door staff to their events, and out of the organisation as a whole', () => {
    const door: LiveAudience = { role: 'door_staff', eventScope: [EVENT] };

    expect(canHear(door, { topic: 'checkin', eventId: EVENT })).toBe(true);
    expect(canHear(door, { topic: 'checkin', eventId: OTHER })).toBe(false);
    expect(canHear(door, { topic: 'events', eventId: null })).toBe(false);
  });
});

describe('a live stream', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens with ready and the reconnect delay', () => {
    const { messages } = open();

    expect(messages).toEqual([expect.objectContaining({ type: 'ready', retry: 3_000 })]);
  });

  it('sends at most one message a second, with each topic and event once', () => {
    const stream = open();

    for (let index = 0; index < 200; index += 1) {
      stream.send([{ topic: 'inventory', eventId: EVENT }]);
    }

    stream.send([{ topic: 'orders', eventId: EVENT }]);
    expect(stream.signals()).toEqual([]);

    vi.advanceTimersByTime(LIVE_BATCH_MS);
    stream.send([{ topic: 'inventory', eventId: EVENT }]);
    vi.advanceTimersByTime(LIVE_BATCH_MS - 1);

    expect(stream.signals()).toEqual([
      [
        { topic: 'inventory', eventId: EVENT },
        { topic: 'orders', eventId: EVENT },
      ],
    ]);

    vi.advanceTimersByTime(1);
    expect(stream.signals()).toHaveLength(2);
  });

  it('sends nothing for signals the audience can’t hear', () => {
    const stream = open({ role: 'door_staff', eventScope: [EVENT] });

    stream.send([{ topic: 'orders', eventId: EVENT }]);
    vi.advanceTimersByTime(LIVE_BATCH_MS * 3);

    expect(stream.signals()).toEqual([]);
  });

  it('asks the screen to catch up when signals may have been missed', () => {
    const stream = open();

    stream.send(null);

    expect(stream.messages.at(-1)).toMatchObject({ type: 'ready', data: { resync: true } });
  });

  it('keeps the connection warm, and ends it so the guard runs again', () => {
    const stream = open();

    vi.advanceTimersByTime(LIVE_HEARTBEAT_MS);
    expect(stream.messages.at(-1)).toMatchObject({ type: 'ping' });

    vi.advanceTimersByTime(LIVE_MAX_AGE_MS);
    expect(stream.isCompleted()).toBe(true);
    expect(stream.stop).toHaveBeenCalledOnce();
  });

  it('stops listening when the browser goes', () => {
    const stream = open();

    stream.subscription.unsubscribe();

    expect(stream.stop).toHaveBeenCalledOnce();
  });
});
