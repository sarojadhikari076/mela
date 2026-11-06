'use client';

import { useSyncExternalStore } from 'react';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribeToSetting(onChange: () => void): () => void {
  const media = window.matchMedia(REDUCED_MOTION);

  media.addEventListener('change', onChange);

  return () => {
    media.removeEventListener('change', onChange);
  };
}

const readSetting = () => window.matchMedia(REDUCED_MOTION).matches;

/**
 * Whether this person has asked for less movement, kept current if they change it mid-session.
 *
 * The server assumes they have. Assuming the opposite would animate a figure on the first paint of
 * a page someone asked to hold still, and the browser corrects it on the very next render, so the
 * cost of guessing this way is nothing.
 *
 * CSS handles motion wherever it can (`motion.css`). This is for the cases it can't: a figure
 * counting up has to know, because the numbers in between are made in JavaScript.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeToSetting, readSetting, () => true);
}
