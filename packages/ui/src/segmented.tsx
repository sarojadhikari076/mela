'use client';

import { ToggleButton, ToggleButtonGroup, Tooltip } from '@heroui/react';
import type { ComponentType, SVGProps } from 'react';

export type SegmentedOption = {
  id: string;
  label: string;
  /** With an icon, the label becomes a tooltip. */
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
};

/** Draws HeroUI's toggle buttons as a segmented control, with `--segment` as the selected step. */
const SEGMENT =
  'h-7 min-w-0 rounded-2xl [--toggle-button-bg-hover:var(--default-hover)] [--toggle-button-bg-pressed:var(--default-hover)] [--toggle-button-bg-selected-hover:var(--segment)] [--toggle-button-bg-selected-pressed:var(--segment)] [--toggle-button-bg-selected:var(--segment)] [--toggle-button-bg:transparent] [--toggle-button-fg-selected:var(--segment-foreground)] [--toggle-button-fg:var(--muted)]';

/** HeroUI's Segment is a Pro component, and this has the same radio behaviour. See doc 04. */
export function Segmented({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly SegmentedOption[];
  /** Null draws nothing as chosen, for a value the server can't know yet. */
  value: string | null;
  onChange: (id: string) => void;
}) {
  return (
    <ToggleButtonGroup
      disallowEmptySelection
      isDetached
      aria-label={label}
      className="gap-0.5 rounded-3xl bg-default p-0.5"
      selectedKeys={value === null ? [] : [value]}
      selectionMode="single"
      size="sm"
      onSelectionChange={(keys) => {
        const [next] = keys;

        if (next !== undefined) {
          onChange(String(next));
        }
      }}
    >
      {options.map(({ id, label: name, icon: Icon }) =>
        Icon ? (
          <Tooltip key={id} delay={0}>
            <ToggleButton isIconOnly aria-label={name} className={`${SEGMENT} size-7 p-0`} id={id}>
              <Icon aria-hidden />
            </ToggleButton>
            <Tooltip.Content>{name}</Tooltip.Content>
          </Tooltip>
        ) : (
          <ToggleButton key={id} className={`${SEGMENT} px-2.5 text-xs`} id={id}>
            {name}
          </ToggleButton>
        ),
      )}
    </ToggleButtonGroup>
  );
}
