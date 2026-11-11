'use client';

import { Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

const WARNING_MS = 2 * 60 * 1_000;
const TICK_MS = 1_000;

/** The ring's radius and its circumference, which is the dash length the animation walks. */
const RING_RADIUS = 6.5;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export type DrainingRingProps = { millisecondsLeft: number };

/**
 * The clock icon, drained by the browser rather than by us. One `animation-duration` set when the
 * hold is first seen and the ring empties exactly as the figures beside it reach zero: no frame
 * of it costs anything, and it cannot drift from the countdown the way a per-second redraw would.
 *
 * It measures the time left when the page opened, not the whole hold. Nobody is told how long a
 * hold is, so a full ring that is already half gone would be the misleading one; a ring that
 * empties when the buyer's time does says the true thing.
 */
function DrainingRing({ millisecondsLeft }: DrainingRingProps) {
  // Annotated rather than cast: `CSSProperties` has no room for custom properties, and doc 11
  // allows no casts in shipped code.
  const ring: CSSProperties & Record<`--${string}`, string> = {
    '--ring-length': String(RING_LENGTH),
    '--ring-duration': `${String(Math.max(0, millisecondsLeft))}ms`,
  };

  return (
    <svg
      aria-hidden
      className="size-3.5 shrink-0 -rotate-90"
      fill="none"
      style={ring}
      viewBox="0 0 16 16"
    >
      <circle cx="8" cy="8" opacity="0.3" r={RING_RADIUS} stroke="currentColor" strokeWidth="2" />
      <circle
        className="drain-ring"
        cx="8"
        cy="8"
        r={RING_RADIUS}
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

export type HoldTimerProps = { expiresAt: string; onEnd: () => void };

/** Only a display. The server releases the hold whatever this says. */
export function HoldTimer({ expiresAt, onEnd }: HoldTimerProps) {
  const t = useTranslations('checkout.hold');
  const [now, setNow] = useState(() => Date.now());
  // Read once, so a re-render never restarts the ring part-way through.
  const [openedAt] = useState(now);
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
  // would ask again every second for as long as the buyer stays on the page.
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
      {/*
        The warning below makes this long enough to wrap: at 320px, left-aligned, it is a
        three-line pill of ragged text with the ring floating at its middle. Centred, a wrapped
        pill still reads as one deliberate thing, and `text-balance`
        splits the lines evenly rather than leaving a single orphaned word.
      */}
      <Paragraph
        className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1 text-center text-sm font-medium text-balance tabular-nums ${
          isEnding ? 'bg-danger text-danger-foreground' : 'bg-default text-foreground'
        }`}
        role="timer"
      >
        <DrainingRing key={expiresAt} millisecondsLeft={new Date(expiresAt).getTime() - openedAt} />
        {/* Said in words too, because colour alone doesn't tell everyone (doc 04). */}
        <span>
          {t.rich(isEnding ? 'endingHeldFor' : 'heldFor', {
            // The countdown is one reading, and a line break through it makes it two.
            clock: () => <span className="whitespace-nowrap">{clock}</span>,
          })}
        </span>
      </Paragraph>
      {/*
        A timer is never read out by itself, so a screen reader hears once when time is short.
        WCAG 2.2.1 lets a hold stay fixed, because it's what keeps tickets fair, but it must warn.
      */}
      <Paragraph aria-live="assertive" className="sr-only">
        {isEnding && left > 0 ? t('warning') : ''}
      </Paragraph>
    </>
  );
}
