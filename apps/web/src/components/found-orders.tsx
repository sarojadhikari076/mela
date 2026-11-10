import { ORDER_STATUS_LABELS, type TicketLookupResult } from '@mela/contracts';
import { formatLongDate, formatTime } from '@mela/i18n';
import Link from 'next/link';

export function Orders({ orders }: TicketLookupResult) {
  return (
    <ul className="flex flex-col gap-3">
      {orders.map(({ code, status, eventName, startsAt, timezone: timeZone, token, ...place }) => (
        <li key={code}>
          {/* A plain link, because the token is in the fragment and stays out of any server log. */}
          <Link
            className="flex flex-col gap-0.5 rounded-xl border border-border bg-surface p-4 hover:bg-surface-secondary"
            href={`/orders/${code}#${token}`}
          >
            <span className="font-semibold">{eventName}</span>
            <span className="text-sm text-muted">
              {startsAt &&
                `${formatLongDate(startsAt, { timeZone })}, ${formatTime(startsAt, { timeZone })} · `}
              {place.venueName}, {place.city}
            </span>
            <span className="text-xs text-muted">
              {code}
              {status !== 'PAID' && ` · ${ORDER_STATUS_LABELS[status]}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
