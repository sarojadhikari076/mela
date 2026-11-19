import type { ReactNode } from 'react';

/**
 * How a fact sits: label above; label beside, with the value moving under it only when the two
 * don't fit (decision 905); or label and value at either end.
 */
const LAYOUTS = {
  stacked: {
    row: 'flex flex-col gap-0.5',
    label: 'text-xs text-muted',
    value: 'text-sm break-words',
  },
  beside: {
    row: 'flex flex-wrap items-baseline gap-x-6 gap-y-0.5',
    label: 'w-48 shrink-0 text-sm text-muted',
    value: 'min-w-0 grow basis-48 text-sm font-medium break-words',
  },
  apart: {
    row: 'flex items-baseline justify-between gap-6',
    label: 'shrink-0 text-sm text-muted',
    // Figures stacked one above another only line up if their digits are the same width.
    value: 'text-right text-sm break-words tabular-nums',
  },
} as const;

export type FactProps = {
  label: string;
  layout?: keyof typeof LAYOUTS;
  /**
   * The line the ones above it add up to: it takes a rule and the weight, so a run of facts
   * reads as a sum rather than a list. The order drawer's payment breakdown marks its totals
   * the same way.
   */
  isTotal?: boolean;
  children: ReactNode;
};

/** One labelled value in a `<dl>`, such as an event's start or a report's contact details. */
export function Fact({ label, layout = 'stacked', isTotal = false, children }: FactProps) {
  const classes = LAYOUTS[layout];
  const total = isTotal ? 'mt-1 border-t border-separator pt-2 font-semibold' : '';

  return (
    <div className={`${classes.row} ${total}`.trim()}>
      <dt className={isTotal ? classes.label.replace('text-muted', '') : classes.label}>{label}</dt>
      <dd className={classes.value}>{children}</dd>
    </div>
  );
}
