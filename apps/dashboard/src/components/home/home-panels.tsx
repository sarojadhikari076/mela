import type { AttentionItem, EventView, OrderSummary } from '@mela/contracts';
import { eventDay, formatDateTimeIn, formatMoney } from '@mela/i18n';
import { EventDateText } from '@mela/ui';
import type { Route } from 'next';
import NextLink from 'next/link';
import { useLocale, useTranslations } from 'next-intl';

import { describeCountdown } from '../../lib/event-summary';
import {
  ATTENTION_ICONS,
  attentionHref,
  attentionTitle,
  describeAttention,
} from '../../lib/labels/attention-labels';
import { eventHref } from '../../lib/navigation';
import { ActionLink } from '../../shared/action-link';
import { AppLink } from '../../shared/app-link';
import { EventArtwork } from '../../shared/event-artwork';
import { Panel } from '../../shared/panel';

const ATTENTION_SHOWN = 5;

export type UpcomingEventProps = { event: EventView; now: number };

/** One event in Home's "Coming up": its art, name, date and city, and how long until it. */
export function UpcomingEvent({ event, now }: UpcomingEventProps) {
  const language = useLocale();
  const { label, value } = describeCountdown(event, now, useTranslations('countdown'));

  return (
    <li>
      <AppLink
        prefetchOnHover
        className="group flex items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus"
        href={eventHref(event)}
      >
        <EventArtwork
          className="size-12 shrink-0 rounded-md !p-0 [&>span]:hidden"
          id={event.id}
          imageUrl={event.coverImageUrl}
          name={event.name}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium group-hover:underline">{event.name}</span>
          <span className="truncate text-xs text-muted">
            <EventDateText
              date={eventDay(event.startsAt, { timeZone: event.timezone, language })}
            />{' '}
            · {event.city}
          </span>
        </span>
        <span className="shrink-0 text-right text-xs text-muted">
          <span className="block">{label}</span>
          <span className="block font-medium text-foreground tabular-nums">{value}</span>
        </span>
      </AppLink>
    </li>
  );
}

export type AttentionPanelProps = { items: AttentionItem[] };

/** What needs the organiser, across their events. Drawn only when there is something. */
export function AttentionPanel({ items }: AttentionPanelProps) {
  const t = useTranslations('notifications');
  const words = useTranslations('attention');

  return (
    <Panel title={t('heading')}>
      <ul className="flex flex-col gap-3">
        {items.slice(0, ATTENTION_SHOWN).map((item) => {
          const Icon = ATTENTION_ICONS[item.kind];

          return (
            <li
              key={`${item.kind}-${item.eventId}-${item.ticketTypeId ?? ''}`}
              className="flex items-start gap-3"
            >
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
              <AppLink
                prefetchOnHover
                className="flex min-w-0 flex-col hover:underline"
                href={attentionHref(item)}
              >
                <span className="truncate text-sm font-medium">{attentionTitle(item)}</span>
                <span className="truncate text-xs text-muted">
                  {describeAttention(item, words)} · {item.eventName}
                </span>
              </AppLink>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export type LatestOrdersProps = {
  orders: OrderSummary[];
  /** One event says nothing on each line, so its name is left off. */
  hasOneEvent: boolean;
  timeZone: string;
};

/** Home's last few orders: buyer and amount, then the code, the event where it says something, and when. */
export function LatestOrders({ orders, hasOneEvent, timeZone }: LatestOrdersProps) {
  const t = useTranslations('home');
  const language = useLocale();

  return (
    <Panel
      action={<ActionLink href="/orders">{t('allOrders')}</ActionLink>}
      title={t('latestOrders')}
    >
      <ul className="flex flex-col divide-y divide-separator">
        {orders.map(({ id, buyerName, eventName, total, paidAt, code }) => (
          <li key={id}>
            <NextLink
              className="flex items-center justify-between gap-4 py-3 first:pt-0 hover:underline"
              href={`/orders?order=${id}` as Route}
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">{buyerName}</span>
                <span className="truncate text-xs text-muted">
                  <span className="font-mono">{code}</span>
                  {!hasOneEvent && ` · ${eventName}`}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm tabular-nums">{formatMoney(total)}</span>
                <span className="block text-xs text-muted">
                  {formatDateTimeIn(paidAt, { timeZone, language })}
                </span>
              </span>
            </NextLink>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
