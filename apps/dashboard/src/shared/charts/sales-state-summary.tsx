import { formatCount } from '@mela/i18n';
import { STATUS_TONES, StatusChip } from '@mela/ui';
import { useTranslations } from 'next-intl';

import type { SalesStateCount } from '../../lib/event-summary';

export type SalesStateSummaryProps = { counts: SalesStateCount[] };

/** Each state named and counted, so nothing depends on its colour. */
export function SalesStateSummary({ counts }: SalesStateSummaryProps) {
  const labels = useTranslations('ticketLabels');

  return (
    <ul className="flex flex-col divide-y divide-separator">
      {counts.map(({ state, count }) => (
        <li
          key={state}
          className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
        >
          <StatusChip tone={STATUS_TONES.ticket[state]}>{labels(`salesState.${state}`)}</StatusChip>
          <span className="text-sm font-medium tabular-nums">{formatCount(count)}</span>
        </li>
      ))}
    </ul>
  );
}
