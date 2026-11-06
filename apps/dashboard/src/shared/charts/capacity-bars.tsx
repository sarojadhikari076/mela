import { formatCount, formatPercent } from '@ticketpulse/i18n';
import { arriveAfter } from '@ticketpulse/ui';

import type { CapacityRow } from '../../lib/event-summary';

const SERIES = [
  { key: 'sold', label: 'Sold', fill: 'bg-accent' },
  { key: 'held', label: 'On hold', fill: 'bg-muted' },
  { key: 'left', label: 'Left', fill: 'bg-default' },
] as const;

export type CapacityBarsProps = { rows: CapacityRow[] };

/**
 * One bar per limit, because pools can overlap and stacking them would count sales twice. Plain
 * HTML, so it's there on first paint and every number can be read without hovering.
 */
export function CapacityBars({ rows }: CapacityBarsProps) {
  return (
    <div className="flex flex-col gap-5">
      <ul className="flex flex-col gap-4">
        {rows.map((row, position) => (
          <li key={row.id} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium">{row.name}</span>
              <span className="shrink-0 text-muted tabular-nums">
                {formatCount(row.sold)} of {formatCount(row.capacity)} ·{' '}
                {formatPercent(row.sold / row.capacity)}
              </span>
            </div>
            <div
              aria-label={`${row.name}: ${formatCount(row.sold)} sold, ${formatCount(row.held)} on hold, ${formatCount(row.left)} left`}
              className="flex h-2 gap-0.5 overflow-hidden rounded-sm"
              role="img"
            >
              {SERIES.map(({ key, fill }) => (
                <span
                  key={key}
                  className={`grow-right ${fill}`}
                  style={{
                    width: `${String((row[key] / row.capacity) * 100)}%`,
                    ...arriveAfter(position * 60),
                  }}
                />
              ))}
            </div>
          </li>
        ))}
      </ul>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {SERIES.map(({ key, label, fill }) => (
          <li key={key} className="flex items-center gap-1.5">
            <span aria-hidden className={`size-2 rounded-sm ${fill}`} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
