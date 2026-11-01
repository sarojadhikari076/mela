'use client';

import { Display, Moon, Sun } from '@gravity-ui/icons';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';

import { Segmented } from './segmented.js';

const THEMES = [
  { id: 'system', label: 'System', icon: Display },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
];

const subscribeToNothing = () => () => undefined;

/** The saved theme is only known in the browser, so the server draws no selection. */
const useIsBrowser = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

export function ThemeSegment() {
  const { theme, setTheme } = useTheme();
  const isBrowser = useIsBrowser();

  return (
    <Segmented
      label="Theme"
      options={THEMES}
      value={isBrowser ? (theme ?? null) : null}
      onChange={setTheme}
    />
  );
}
