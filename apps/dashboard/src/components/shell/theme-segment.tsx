'use client';

import { Display, Moon, Sun } from '@gravity-ui/icons';
import { ToggleButton, ToggleButtonGroup, Tooltip } from '@heroui/react';
import { useTheme } from 'next-themes';

import type { NavIcon } from '../../lib/navigation';

const THEMES: { id: string; label: string; icon: NavIcon }[] = [
  { id: 'system', label: 'System', icon: Display },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
];

/** Draws HeroUI's toggle buttons as a segmented control, with `--segment` as the selected step. */
const SEGMENT =
  'size-7 min-w-0 rounded-2xl p-0 [--toggle-button-bg-hover:var(--default-hover)] [--toggle-button-bg-pressed:var(--default-hover)] [--toggle-button-bg-selected-hover:var(--segment)] [--toggle-button-bg-selected-pressed:var(--segment)] [--toggle-button-bg-selected:var(--segment)] [--toggle-button-bg:transparent] [--toggle-button-fg-selected:var(--segment-foreground)] [--toggle-button-fg:var(--muted)]';

export function ThemeSegment() {
  const { theme = 'system', setTheme } = useTheme();

  return (
    <ToggleButtonGroup
      disallowEmptySelection
      isDetached
      aria-label="Theme"
      className="gap-0.5 rounded-3xl bg-default p-0.5"
      selectedKeys={[theme]}
      selectionMode="single"
      size="sm"
      onSelectionChange={(keys) => {
        const [next] = keys;

        if (next !== undefined) {
          setTheme(String(next));
        }
      }}
    >
      {THEMES.map(({ id, label, icon: Icon }) => (
        <Tooltip key={id} delay={0}>
          <ToggleButton isIconOnly aria-label={label} className={SEGMENT} id={id}>
            <Icon aria-hidden />
          </ToggleButton>
          <Tooltip.Content>{label}</Tooltip.Content>
        </Tooltip>
      ))}
    </ToggleButtonGroup>
  );
}
