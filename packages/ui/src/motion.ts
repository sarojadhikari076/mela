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

/**
 * The inline half of `swap-slot` in `motion.css`: where one layer waits while another is on
 * screen. Only the layer that leaves needs one, and the direction is the message.
 */
export type SwapFromArgs = { x?: string; y?: string };

export function swapFrom(offset: SwapFromArgs): CSSProperties & Record<`--${string}`, string> {
  return { '--swap-x': offset.x ?? '0', '--swap-y': offset.y ?? '0' };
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

/**
 * The duration scale in milliseconds, for the two places that cannot read CSS: a figure rolled
 * frame by frame, and a chart library that takes a number. `motion.spec.ts` checks every value
 * here against the `--duration-*` declarations in `motion.css`, so the two cannot drift.
 */
export const DURATION = {
  instant: 70,
  fast: 120,
  base: 180,
  slow: 260,
  deliberate: 460,
} as const;

/** The budget a figure gets to roll. */
export const ROLL_MS = DURATION.deliberate;
