'use client';

import { useSyncExternalStore } from 'react';

/** Material 3's compact window, doc 04's phone. 600, not Tailwind's `sm`, to match the size classes. */
const COMPACT_BELOW_PX = 600;

/** Range syntax, so the boundary is exactly 600px (Safari 16.4, Tailwind 4's floor). */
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
 * Whether the window is phone-sized, kept current. The one window query the dashboard needs: an
 * overlay is pinned to the window, and React Aria needs the sheet's edge as a prop, not CSS. The
 * server guesses "not a phone", which only a closed sheet ever renders on.
 */
export function useIsCompactWindow(): boolean {
  return useSyncExternalStore(subscribeToWidth, readWidth, () => false);
}
