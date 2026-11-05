'use client';

import { Clock } from '@gravity-ui/icons';
import { useEffect, useRef, useState } from 'react';

const WARNING_MS = 2 * 60 * 1_000;
const TICK_MS = 1_000;

export type HoldTimerProps = { expiresAt: string; onEnd: () => void };

/** Only a display. The server releases the hold whatever this says. */
export function HoldTimer({ expiresAt, onEnd }: HoldTimerProps) {
  const [now, setNow] = useState(() => Date.now());
  const ended = useRef<string | null>(null);
  const left = new Date(expiresAt).getTime() - now;

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);

    return () => {
      clearInterval(timer);
    };
  }, []);

  // Once per hold, not once per second: `left` changes on every tick, so an unguarded call here
  // asked again every second for as long as the buyer stayed on the page.
  useEffect(() => {
    if (left <= 0 && ended.current !== expiresAt) {
      ended.current = expiresAt;
      onEnd();
    }
  }, [left, onEnd, expiresAt]);

  const seconds = Math.max(0, Math.ceil(left / TICK_MS));
  const clock = `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;
  const isEnding = left < WARNING_MS;

  return (
    <>
      <p
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium tabular-nums ${
          isEnding ? 'bg-danger text-danger-foreground' : 'bg-default text-foreground'
        }`}
        role="timer"
      >
        <Clock aria-hidden className="size-3.5" />
        {/* Said in words too, because colour alone doesn't tell everyone (doc 04). */}
        {isEnding && 'Almost out of time. '}Tickets held for {clock}
      </p>
      {/*
        A timer is never read out by itself, so a screen reader hears once when time is short.
        WCAG 2.2.1 lets a hold stay fixed, because it's what keeps tickets fair, but it must warn.
      */}
      <p aria-live="assertive" className="sr-only">
        {isEnding && left > 0
          ? 'Under 2 minutes left to finish, then your tickets are released.'
          : ''}
      </p>
    </>
  );
}
