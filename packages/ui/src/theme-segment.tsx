'use client';

import { Display, Moon, Sun } from '@gravity-ui/icons';
import { useTheme } from 'next-themes';

import { Segmented } from './segmented.js';
import { useIsBrowser } from './use-browser-value.js';

const THEMES = [
  { id: 'system', label: 'System', icon: Display },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
];

export function ThemeSegment() {
  const { theme, setTheme } = useTheme();
  // The saved theme is only known in the browser, so the server draws no selection.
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
