import { Uniwind, useUniwind } from 'uniwind';

import type { DeviceStore } from './device-store';

export const THEME_CHOICES = ['system', 'light', 'dark'] as const;

export type ThemeChoice = (typeof THEME_CHOICES)[number];

/** The device store's name for the phone's theme, which a fresh install clears (994). */
export const THEME = 'theme';

function isThemeChoice(value: string | null): value is ThemeChoice {
  return THEME_CHOICES.some((choice) => choice === value);
}

/** The phone's choice, or its own light or dark when it has made none or kept something unknown. */
export function savedTheme(store: DeviceStore): ThemeChoice {
  const saved = store.read(THEME);

  return isThemeChoice(saved) ? saved : 'system';
}

/** Called once as the app starts, before the first frame, so it never flashes the other theme. */
export function applySavedTheme(store: DeviceStore): void {
  Uniwind.setTheme(savedTheme(store));
}

type UniwindState = { theme: string; hasAdaptiveThemes: boolean };

/** Which choice the theme in use came from: following the phone, or set to one. */
export function themeInUse({ theme, hasAdaptiveThemes }: UniwindState): ThemeChoice {
  if (hasAdaptiveThemes) {
    return 'system';
  }

  return theme === 'dark' ? 'dark' : 'light';
}

/**
 * The theme, and a way to choose another (decision 990). It is this phone's, as the web's is each
 * browser's: Uniwind applies it, and sets the system's colour scheme too, so alerts, the keyboard
 * and the status bar match.
 */
export function useThemeChoice(store: DeviceStore): [ThemeChoice, (choice: ThemeChoice) => void] {
  const choice = themeInUse(useUniwind());

  return [
    choice,
    (next) => {
      store.write(THEME, next);
      Uniwind.setTheme(next);
    },
  ];
}
