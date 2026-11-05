import { Chip } from '@heroui/react';
import { formatCount } from '@ticketpulse/i18n';

import type { SalesStateCount } from '../../lib/event-summary';
import {
  TICKET_SALES_STATE_COLORS,
  TICKET_SALES_STATE_LABELS,
} from '../../lib/labels/ticket-labels';

export type SalesStateSummaryProps = { counts: SalesStateCount[] };

/** Each state named and counted, so nothing depends on its colour. */
export function SalesStateSummary({ counts }: SalesStateSummaryProps) {
  return (
    <ul className="flex flex-col divide-y divide-separator">
      {counts.map(({ state, count }) => (
        <li
          key={state}
          className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
        >
          <Chip color={TICKET_SALES_STATE_COLORS[state]} size="sm" variant="soft">
            {TICKET_SALES_STATE_LABELS[state]}
          </Chip>
          <span className="text-sm font-medium tabular-nums">{formatCount(count)}</span>
        </li>
      ))}
    </ul>
  );
}
