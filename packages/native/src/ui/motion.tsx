import { createContext, useContext } from 'react';

const MotionContext = createContext(true);

/** Whether Mela's own motion runs: off together with HeroUI Native's, in `Providers`. */
export const MotionProvider = MotionContext.Provider;

/**
 * Whether the app's own entrances, chart draws and pulses should run (decision 1015). One switch
 * with HeroUI Native's: off in tests, where Jest runs Reanimated's web code and its layout
 * animations reach for a DOM Jest doesn't have. The phone's reduced-motion setting is Reanimated's
 * to honour, and each piece honours it too.
 */
export function useMotion(): boolean {
  return useContext(MotionContext);
}
