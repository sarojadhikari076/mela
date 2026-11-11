import type { OrderEvent } from '@mela/contracts';
import { formatDateTimeIn } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';

import {
  describeOrderEvent,
  ORDER_EVENT_TONES,
  type OrderEventTone,
} from '../../lib/labels/order-labels';

const MARKERS: Record<OrderEventTone, string> = {
  default: 'bg-muted',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

export type OrderTimelineProps = {
  events: OrderEvent[];
  currency: string;
  timeZone: string;
};

/** Read-only history, newest first. A list, as HeroUI Pro's Timeline is, with its rail for show. */
export function OrderTimeline({ events, currency, timeZone }: OrderTimelineProps) {
  const t = useTranslations('order');
  const language = useLocale();

  return (
    <ol aria-label={t('timeline')} className="flex flex-col">
      {events.map((event, index) => {
        const { title, detail } = describeOrderEvent(event, currency, t);

        return (
          <li key={event.id} className="flex gap-3">
            <span aria-hidden="true" className="flex w-2 shrink-0 flex-col items-center">
              <span
                className={`mt-1.5 size-2 shrink-0 rounded-full ${MARKERS[ORDER_EVENT_TONES[event.type]]}`}
              />
              {index < events.length - 1 && <span className="w-px grow bg-separator" />}
            </span>
            <div className="flex min-w-0 grow flex-col pb-3">
              <span className="text-sm break-words">{title}</span>
              {detail && <span className="text-xs break-words text-muted">{detail}</span>}
              <span className="text-xs text-muted">
                {event.actorName},{' '}
                <time dateTime={event.occurredAt}>
                  {formatDateTimeIn(event.occurredAt, { timeZone, language })}
                </time>
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
