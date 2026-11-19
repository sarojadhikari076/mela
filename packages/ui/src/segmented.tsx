'use client';

import {
  ToggleButton,
  ToggleButtonGroup,
  toggleButtonGroupVariants,
  toggleButtonVariants,
  Tooltip,
} from '@heroui/react';
import type { ComponentType, SVGProps } from 'react';
import { SelectionIndicator } from 'react-aria-components/SelectionIndicator';

export type SegmentedOption = {
  id: string;
  label: string;
  /** With an icon, the label becomes a tooltip. */
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  /** The label's own language, when it isn't the page's, as "नेपाली" is in an English one. */
  lang?: string;
};

/** `md` matches a field or button, for sitting in a toolbar beside them. */
const SEGMENT_SIZES = {
  sm: { label: 'h-7 px-2.5 text-xs', icon: 'size-7 p-0' },
  md: { label: 'h-8 px-3 text-sm', icon: 'size-8 p-0' },
} as const;

/** The indicator is the only fill, so nothing else may paint behind a segment. */
const SEGMENT =
  'min-w-0 rounded-2xl transition-colors [--toggle-button-bg-hover:transparent] [--toggle-button-bg-pressed:transparent] [--toggle-button-bg-selected-hover:transparent] [--toggle-button-bg-selected-pressed:transparent] [--toggle-button-bg-selected:transparent] [--toggle-button-bg:transparent] [--toggle-button-fg-selected:var(--segment-foreground)] [--toggle-button-fg:var(--muted)]';

/** React Aria moves this between segments. Only what's listed here animates. */
const INDICATOR =
  'absolute inset-0 -z-10 rounded-[inherit] bg-segment shadow-surface transition-[translate,width,height] duration-(--duration-slow) ease-(--ease-out-fluid) motion-reduce:transition-none';

const TRACK = 'gap-0.5 rounded-3xl bg-default p-0.5';

export type SegmentSize = keyof typeof SEGMENT_SIZES;

/**
 * The same look for a row of links, where each choice is an address, such as a list's range
 * (decision 900): HeroUI's own toggle-button classes with this file's overrides, and the chosen
 * one marked with `data-selected` and carrying the indicator.
 */
export const segmentedLinkClasses = (size: SegmentSize) => ({
  track: `${toggleButtonGroupVariants({ isDetached: true }).base()} ${TRACK}`,
  segment: `${toggleButtonVariants({ size: 'sm' })} ${SEGMENT} ${SEGMENT_SIZES[size].label}`,
  indicator: INDICATOR,
});

export type SegmentedProps = {
  label: string;
  options: readonly SegmentedOption[];
  /** Null draws nothing as chosen, for a value the server can't know yet. */
  value: string | null;
  onChange: (id: string) => void;
  size?: SegmentSize;
};

/** HeroUI's Segment is a Pro component, so this is our own version of it. See doc 04. */
export function Segmented({ label, options, value, onChange, size = 'sm' }: SegmentedProps) {
  return (
    <ToggleButtonGroup
      disallowEmptySelection
      isDetached
      aria-label={label}
      className={TRACK}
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
      {options.map(({ id, label: name, icon: Icon, lang }) =>
        Icon ? (
          <Tooltip key={id} delay={0}>
            <ToggleButton
              isIconOnly
              aria-label={name}
              className={`${SEGMENT} ${SEGMENT_SIZES[size].icon}`}
              id={id}
            >
              <SelectionIndicator className={INDICATOR} />
              <Icon aria-hidden />
            </ToggleButton>
            <Tooltip.Content>{name}</Tooltip.Content>
          </Tooltip>
        ) : (
          <ToggleButton key={id} className={`${SEGMENT} ${SEGMENT_SIZES[size].label}`} id={id}>
            <SelectionIndicator className={INDICATOR} />
            <span lang={lang}>{name}</span>
          </ToggleButton>
        ),
      )}
    </ToggleButtonGroup>
  );
}
