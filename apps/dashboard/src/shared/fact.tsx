import type { ReactNode } from 'react';

/** How a fact sits: label above, label beside on wider screens, or label and value at either end. */
const LAYOUTS = {
  stacked: {
    row: 'flex flex-col gap-0.5',
    label: 'text-xs text-muted',
    value: 'text-sm break-words',
  },
  beside: {
    row: 'flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-6',
    label: 'text-sm text-muted sm:w-48 sm:shrink-0',
    value: 'min-w-0 text-sm font-medium break-words',
  },
  apart: {
    row: 'flex items-baseline justify-between gap-6',
    label: 'shrink-0 text-sm text-muted',
    value: 'text-right text-sm break-words',
  },
} as const;

export type FactProps = {
  label: string;
  layout?: keyof typeof LAYOUTS;
  children: ReactNode;
};

/** One labelled value in a `<dl>`, such as an event's start or a report's contact details. */
export function Fact({ label, layout = 'stacked', children }: FactProps) {
  const classes = LAYOUTS[layout];

  return (
    <div className={classes.row}>
      <dt className={classes.label}>{label}</dt>
      <dd className={classes.value}>{children}</dd>
    </div>
  );
}
