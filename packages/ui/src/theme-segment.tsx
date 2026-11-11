'use client';

import { Display, Moon, Sun } from '@gravity-ui/icons';
import { useTheme } from 'next-themes';

import { Segmented } from './segmented.js';
import { useIsBrowser } from './use-browser-value.js';

/** What the switch and its three choices are called, read aloud and shown as tooltips. */
export type ThemeLabels = { theme: string; system: string; light: string; dark: string };

const ENGLISH: ThemeLabels = { theme: 'Theme', system: 'System', light: 'Light', dark: 'Dark' };

export type ThemeSegmentProps = {
  /** In the page's language (decisions 440 and 442). English when left out. */
  labels?: ThemeLabels;
};

export function ThemeSegment({ labels = ENGLISH }: ThemeSegmentProps) {
  const { theme, setTheme } = useTheme();
  // The saved theme is only known in the browser, so the server draws no selection.
  const isBrowser = useIsBrowser();

  return (
    <Segmented
      label={labels.theme}
      options={[
        { id: 'system', label: labels.system, icon: Display },
        { id: 'light', label: labels.light, icon: Sun },
        { id: 'dark', label: labels.dark, icon: Moon },
      ]}
      value={isBrowser ? (theme ?? null) : null}
      onChange={setTheme}
    />
  );
}
