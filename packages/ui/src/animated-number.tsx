'use client';

import { useEffect, useRef, useState } from 'react';

import { rollStep, ROLL_MS } from './motion.js';
import { useReducedMotion } from './use-reduced-motion.js';

export type AnimatedNumberProps = {
  /** The figure now. Minor units for money, so nothing here deals in fractions. */
  value: number;
  /** How to write it. Called for every frame, so keep it to formatting. */
  format: (value: number) => string;
  className?: string;
};

/**
 * A figure that rolls to its new value instead of jumping, for the moments doc 04 names: the
 * checkout total as the basket changes, and a dashboard KPI as its range changes.
 *
 * Three rules it keeps, because this is money on screen:
 *
 * 1. **It never rolls on first paint.** A buyer sees the real price immediately and watches it
 *    change only when they change it. A total counting up from zero on arrival would be a lie
 *    about a price, which is the one thing doc 00 will not have.
 * 2. **An interrupted roll carries on from where it is.** Pressing "+" three times quickly moves
 *    the figure once, smoothly, rather than restarting from the price before the first press.
 * 3. **Only the real figure is announced.** The frames in between are hidden from screen readers,
 *    so a total is read once and not thirty times.
 */
export function AnimatedNumber({ value, format, className = '' }: AnimatedNumberProps) {
  const isReduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  // What is on screen this instant, which `shown` can't tell the next roll from inside an effect.
  const onScreen = useRef(value);

  useEffect(() => {
    const from = onScreen.current;

    if (isReduced || from === value) {
      onScreen.current = value;
      setShown(value);

      return undefined;
    }

    const startedAt = performance.now();
    let frame = requestAnimationFrame(function step(now: number) {
      const progress = Math.min(1, (now - startedAt) / ROLL_MS);
      const next = rollStep(from, value, progress);

      onScreen.current = next;
      setShown(next);

      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    });

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [value, isReduced]);

  return (
    <span className={`tabular-nums ${className}`}>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
