import { Calendar, Receipt } from '@gravity-ui/icons';
import { roleCan, type EventView, type SalesTrend } from '@mela/contracts';
import {
  HOME_TIME_ZONE,
  formatCount,
  formatEventDay,
  formatEventWhen,
  formatMoney,
} from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import type { Route } from 'next';
import NextLink from 'next/link';
import { redirect } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';

import { describeCountdown, requestTime } from '../../lib/event-summary';
import {
  ATTENTION_ICONS,
  attentionHref,
  attentionTitle,
  describeAttention,
} from '../../lib/labels/attention-labels';
import { eventHref } from '../../lib/navigation';
import { describeRange, rangeLabel, readCurrency, readSalesRange } from '../../lib/sales-range';
import { getEventDirectory } from '../../lib/server/event-directory';
import { getOrganizationTrend } from '../../lib/server/sales';
import {
  getActiveMembership,
  getAttention,
  getCurrentUser,
  getOrganizationOrders,
} from '../../lib/server/session';
import { ActionLink } from '../../shared/action-link';
import { AppLink } from '../../shared/app-link';
import { ButtonLink } from '../../shared/button-link';
import { describeChange } from '../../shared/charts/describe-change';
import { Kpi, KpiGroup } from '../../shared/charts/kpi';
import { SalesCurrencyNote } from '../../shared/charts/sales-currency-note';
import { SalesPanel } from '../../shared/charts/sales-panel';
import { Sparkline } from '../../shared/charts/sparkline';
import { TrendChip } from '../../shared/charts/trend-chip';
import { EventArtwork } from '../../shared/event-artwork';
import { Panel } from '../../shared/panel';
import { PageHeader } from '../../shared/shell/page-header';

const WEEK = 7;
const RECENT_ORDERS = 5;
const UPCOMING_SHOWN = 3;

type HomeWords = Awaited<ReturnType<typeof getTranslations<'home'>>>;

/** Doc 04's five-second answer: how are sales, in one sentence, in the account's language. */
function salesSentence({ totals, previous }: SalesTrend, t: HomeWords): string {
  if (totals.items === 0) {
    return t('noSalesWeek');
  }

  const change = previous && describeChange(totals.items, previous.items);
  const sold = t('soldThisWeek', { count: totals.items });

  return change
    ? t('soldThisWeekChange', {
        sold,
        direction: change.isUp ? 'up' : 'down',
        percent: change.percent,
      })
    : sold;
}

export type UpcomingEventProps = { event: EventView; now: number };

function UpcomingEvent({ event, now }: UpcomingEventProps) {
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
            {formatEventDay(event.startsAt, { timeZone: event.timezone, language })} · {event.city}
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

export type DashboardPageProps = {
  searchParams: Promise<{ days?: string | string[]; currency?: string | string[] }>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const [user, organization] = await Promise.all([getCurrentUser(), getActiveMembership()]);

  if (!organization) {
    redirect('/organizations/new');
  }

  const params = await searchParams;
  const attentionWords = await getTranslations('attention');
  const t = await getTranslations('home');
  const nav = await getTranslations('nav');
  const notifications = await getTranslations('notifications');
  const charts = await getTranslations('charts');
  const language = await getLocale();
  const days = readSalesRange(params.days);
  const currency = readCurrency(params.currency);
  const [week, trend, recent, events, attention] = await Promise.all([
    getOrganizationTrend(organization.id, WEEK, currency),
    getOrganizationTrend(organization.id, days, currency),
    getOrganizationOrders(organization.id, {
      page: 1,
      pageSize: RECENT_ORDERS,
      sort: 'paidAt',
      dir: 'desc',
    }),
    getEventDirectory(organization.id),
    getAttention(organization.id).catch(() => []),
  ]);
  const now = requestTime();
  const upcoming = events
    .filter(({ status, endsAt }) => status === 'PUBLISHED' && Date.parse(endsAt) > now)
    .toSorted((first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt))
    .slice(0, UPCOMING_SHOWN);
  const canEdit = roleCan(organization.role, 'write', 'Event');
  const firstName = user?.name.split(/\s+/)[0] ?? '';
  const period = describeRange(days, charts);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description={t('welcomeBack', { name: firstName, organisation: organization.name })}
        title={week ? salesSentence(week, t) : t('welcome', { name: firstName })}
      />

      {trend && <SalesCurrencyNote own={organization.currency} sold={trend.currencies} />}

      {trend && (
        <KpiGroup columns={3}>
          <Kpi
            detail={rangeLabel(days, charts)}
            label={t('revenue')}
            trend={
              trend.previous && (
                <TrendChip
                  current={trend.totals.gross.amountMinor}
                  period={charts('trendPeriod')}
                  previous={trend.previous.gross.amountMinor}
                />
              )
            }
            value={formatMoney(trend.totals.gross)}
          >
            <Sparkline values={trend.points.map(({ gross }) => gross.amountMinor)} />
          </Kpi>
          <Kpi
            detail={rangeLabel(days, charts)}
            label={t('orders')}
            trend={
              trend.previous && (
                <TrendChip
                  current={trend.totals.orders}
                  period={charts('trendPeriod')}
                  previous={trend.previous.orders}
                />
              )
            }
            value={formatCount(trend.totals.orders)}
          >
            <Sparkline values={trend.points.map(({ orders }) => orders)} />
          </Kpi>
          <Kpi
            detail={rangeLabel(days, charts)}
            label={t('itemsSold')}
            trend={
              trend.previous && (
                <TrendChip
                  current={trend.totals.items}
                  period={charts('trendPeriod')}
                  previous={trend.previous.items}
                />
              )
            }
            value={formatCount(trend.totals.items)}
          >
            <Sparkline values={trend.points.map(({ items }) => items)} />
          </Kpi>
        </KpiGroup>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-3">
        {trend && <SalesPanel period={period} trend={trend} />}

        <div className={`flex min-w-0 flex-col gap-6 ${trend ? '' : 'xl:col-span-3'}`}>
          <Panel
            action={<ActionLink href="/events">{t('allEvents')}</ActionLink>}
            title={t('comingUp')}
          >
            {upcoming.length === 0 ? (
              <EmptyState
                isPlain
                action={canEdit && <ButtonLink href="/events/new">{nav('newEvent')}</ButtonLink>}
                icon={Calendar}
                size="sm"
                title={t('nothingOnSale')}
              >
                {t('publishHint')}
              </EmptyState>
            ) : (
              <ul className="flex flex-col gap-3">
                {upcoming.map((event) => (
                  <UpcomingEvent key={event.id} event={event} now={now} />
                ))}
              </ul>
            )}
          </Panel>

          {attention.length > 0 && (
            <Panel title={notifications('heading')}>
              <ul className="flex flex-col gap-3">
                {attention.slice(0, RECENT_ORDERS).map((item) => {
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
                          {describeAttention(item, attentionWords)} · {item.eventName}
                        </span>
                      </AppLink>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}
        </div>
      </div>

      {recent && (
        <Panel
          action={recent.total > 0 && <ActionLink href="/orders">{t('allOrders')}</ActionLink>}
          title={t('latestOrders')}
        >
          {recent.items.length === 0 ? (
            <EmptyState isPlain icon={Receipt} size="sm" title={t('noOrders')}>
              {t('shareHint')}
            </EmptyState>
          ) : (
            <ul className="flex flex-col divide-y divide-separator">
              {recent.items.map(({ id, buyerName, eventName, total, paidAt, code }) => (
                <li key={id}>
                  <NextLink
                    className="flex items-center justify-between gap-4 py-3 first:pt-0 hover:underline"
                    href={`/orders?order=${id}` as Route}
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium">{buyerName}</span>
                      <span className="truncate text-xs text-muted">
                        {code} · {eventName}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm tabular-nums">{formatMoney(total)}</span>
                      <span className="block text-xs text-muted">
                        {formatEventWhen(paidAt, { timeZone: HOME_TIME_ZONE, language })}
                      </span>
                    </span>
                  </NextLink>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}
