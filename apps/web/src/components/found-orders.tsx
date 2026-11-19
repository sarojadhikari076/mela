import { ChevronRight } from '@gravity-ui/icons';
import type { TicketLookupResult } from '@mela/contracts';
import { eventStart } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';

import { Link } from '../i18n/navigation';

/** Each order a code opened, as one row of a list (spec 4.3), the newest first as the API sends. */
export function Orders({ orders }: TicketLookupResult) {
  const t = useTranslations('tickets');
  const language = useLocale();

  return (
    <ul className="flex flex-col divide-y divide-separator overflow-hidden rounded-lg border border-border bg-surface">
      {orders.map(({ code, status, eventName, startsAt, timezone: timeZone, token, ...place }) => (
        <li key={code}>
          {/* A plain link, because the token is in the fragment and stays out of any server log. */}
          <Link
            className="flex items-center gap-3 p-4 transition-colors hover:bg-surface-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
            href={`/orders/${code}#${token}`}
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-semibold">{eventName}</span>
              <span className="text-sm text-muted">
                {startsAt && `${eventStart(startsAt, { timeZone, language }).text} · `}
                {place.venueName}, {place.city}
              </span>
              <span className="font-mono text-xs text-muted">
                {code}
                {status !== 'PAID' && <span className="font-sans"> · {t(`status.${status}`)}</span>}
              </span>
            </span>
            <ChevronRight aria-hidden className="shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
