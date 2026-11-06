import type { CSSProperties } from 'react';

/**
 * The parts of the motion system that are not CSS: the easing a rolling figure follows, and
 * the one inline style the stylesheet's staggered utilities read. Pure, so a server component
 * may use it; `use-reduced-motion.ts` holds the half that needs the browser.
 */

/** The inline half of `arrive`, `grow-up`, `grow-right` and `print-ticket` in `motion.css`. */
export function arriveAfter(milliseconds: number): CSSProperties & Record<`--${string}`, string> {
  return { '--arrive-delay': `${String(milliseconds)}ms` };
}

/** Fast first, settling at the end, so the figure it lands on is the one the eye reads. */
export function easeOut(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

/**
 * Where a roll from `from` to `to` has got to. Whole units only, because a half penny is not a
 * price, and exactly `to` once it's over, so a rounded frame can never be the figure left on
 * screen.
 */
export function rollStep(from: number, to: number, progress: number): number {
  if (progress <= 0) {
    return from;
  }

  if (progress >= 1) {
    return to;
  }

  return Math.round(from + (to - from) * easeOut(progress));
}

/** `--duration-deliberate` in `motion.css`, which is the budget a figure gets to roll. */
export const ROLL_MS = 460;
