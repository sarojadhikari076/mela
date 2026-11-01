'use client';

import { Clock } from '@gravity-ui/icons';
import { useEffect, useState } from 'react';

const WARNING_MS = 2 * 60 * 1_000;
const TICK_MS = 1_000;

/** Only a display. The server releases the hold whatever this says. */
export function HoldTimer({ expiresAt, onEnd }: { expiresAt: string; onEnd: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const left = new Date(expiresAt).getTime() - now;

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);

    return () => {
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (left <= 0) {
      onEnd();
    }
  }, [left, onEnd]);

  const seconds = Math.max(0, Math.ceil(left / TICK_MS));
  const clock = `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;
  const isEnding = left < WARNING_MS;

  return (
    <p
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium tabular-nums ${
        isEnding ? 'bg-danger text-danger-foreground' : 'bg-default text-foreground'
      }`}
      role="timer"
    >
      <Clock aria-hidden className="size-3.5" />
      Tickets held for {clock}
    </p>
  );
}
