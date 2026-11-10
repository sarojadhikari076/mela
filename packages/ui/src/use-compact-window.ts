'use client';

import { useSyncExternalStore } from 'react';

/**
 * Material 3's compact window, and doc 04's phone: below this the window is a thing held in one
 * hand, above it there is a pointer and room beside the page.
 *
 * 600 rather than Tailwind's `sm` (640) because doc 04 already settled the thresholds on
 * Material's window size classes, and a second set 40px away would be two answers to one
 * question. Nothing here is a `sm:` class, so the two can't disagree: whatever reads this gets
 * the same number the size classes use.
 */
const COMPACT_BELOW_PX = 600;

/**
 * Range syntax, so the boundary is exactly 600 and not 599.98. Tailwind 4 asks for Safari 16.4,
 * which is also where media query ranges landed, so this costs no browser the repo supports.
 */
const COMPACT = `(width < ${String(COMPACT_BELOW_PX)}px)`;

function subscribeToWidth(onChange: () => void): () => void {
  const media = window.matchMedia(COMPACT);

  media.addEventListener('change', onChange);

  return () => {
    media.removeEventListener('change', onChange);
  };
}

const readWidth = () => window.matchMedia(COMPACT).matches;

/**
 * Whether the window is phone-sized, kept current if it changes -- a rotation, a resized browser,
 * an iPad splitting its screen.
 *
 * **This is the one thing in the dashboard a window media query is right for.** Doc 04's rule is
 * that the page skeleton is set by the window and everything filling a cell of it is set by its
 * own width, and it names "the drawer-versus-page decision" as skeleton. An overlay is not in a
 * cell of anything: it is pinned to an edge of the window, so the window is its container and
 * asking about it is asking about itself. Everything *inside* a sheet still sizes from its own
 * container query, as it did before.
 *
 * It is read in JavaScript rather than CSS because React Aria drives a sheet's gestures, snapping
 * and exit from a scroll container, and `sheet.css` says in as many words not to move the panel
 * with CSS -- "Do not set transform or position on the panel; that fights the scrollport". The
 * edge a sheet rests against is a prop, so the decision has to reach it as one.
 *
 * The server assumes it is not a phone. A sheet is only ever on screen because someone pressed
 * something, which cannot happen before hydration, so the first render of a closed sheet is the
 * only one that can be built on the guess and nothing about it is visible.
 */
export function useIsCompactWindow(): boolean {
  return useSyncExternalStore(subscribeToWidth, readWidth, () => false);
}
