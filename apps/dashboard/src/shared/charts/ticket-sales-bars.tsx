import type { SalesSummary } from '@ticketpulse/contracts';
import { formatCount, formatMoney } from '@ticketpulse/i18n';
import { arriveAfter } from '@ticketpulse/ui';

const SHOWN = 6;

export type TicketSalesBarsProps = { tickets: SalesSummary['byTicket'] };

/** What's earning the money, largest first, with every figure in words. */
export function TicketSalesBars({ tickets }: TicketSalesBarsProps) {
  const ranked = [...tickets]
    .sort((first, second) => second.revenue.amountMinor - first.revenue.amountMinor)
    .slice(0, SHOWN);
  const highest = ranked[0]?.revenue.amountMinor ?? 1;

  return (
    <ul className="flex flex-col gap-4">
      {ranked.map(({ ticketTypeId, name, sold, revenue }, position) => (
        <li key={ticketTypeId} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium">{name}</span>
            <span className="shrink-0 text-muted tabular-nums">
              {formatCount(sold)} sold ·{' '}
              <span className="text-foreground">{formatMoney(revenue)}</span>
            </span>
          </div>
          <div aria-hidden className="h-2 overflow-hidden rounded-sm bg-default">
            <div
              className="grow-right h-full rounded-sm bg-accent"
              style={{
                width: `${String((revenue.amountMinor / highest) * 100)}%`,
                ...arriveAfter(position * 60),
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
