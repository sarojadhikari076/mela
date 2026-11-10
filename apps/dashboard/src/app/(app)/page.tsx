import { Calendar, ChartAreaStacked, Receipt } from '@gravity-ui/icons';
import { roleCan, type EventView, type SalesTrend } from '@mela/contracts';
import {
  HOME_TIME_ZONE,
  formatCount,
  formatDateTime,
  formatLongDate,
  formatMoney,
  formatPlural,
} from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import type { Route } from 'next';
import NextLink from 'next/link';
import { redirect } from 'next/navigation';

import { describeCountdown, requestTime } from '../../lib/event-summary';
import {
  ATTENTION_ICONS,
  attentionHref,
  attentionTitle,
  describeAttention,
} from '../../lib/labels/attention-labels';
import { eventHref } from '../../lib/navigation';
import { describeRange, rangeLabel, readSalesRange } from '../../lib/sales-range';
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
import { Kpi, KpiGroup } from '../../shared/charts/kpi';
import { RangeTabs } from '../../shared/charts/range-tabs';
import { SalesChart } from '../../shared/charts/sales-chart';
import { Sparkline } from '../../shared/charts/sparkline';
import { describeChange, TrendChip } from '../../shared/charts/trend-chip';
import { ListScope } from '../../shared/data/list-scope';
import { EventArtwork } from '../../shared/event-artwork';
import { Panel } from '../../shared/panel';
import { PageHeader } from '../../shared/shell/page-header';

const WEEK = 7;
const RECENT_ORDERS = 5;
const UPCOMING_SHOWN = 3;

/** Doc 04's five-second answer: how are sales, in one sentence. */
function salesSentence({ totals, previous }: SalesTrend): string {
  if (totals.items === 0) {
    return 'No sales this week yet';
  }

  const change = previous && describeChange(totals.items, previous.items);
  const sold = `${formatPlural(totals.items, 'ticket')} sold this week`;

  return change ? `${sold}, ${change.isUp ? 'up' : 'down'} ${change.percent}` : sold;
}

export type UpcomingEventProps = { event: EventView; now: number };

function UpcomingEvent({ event, now }: UpcomingEventProps) {
  const { label, value } = describeCountdown(event, now);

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
            {formatLongDate(event.startsAt, { timeZone: event.timezone })} · {event.city}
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
  searchParams: Promise<{ days?: string | string[] }>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const [user, organization] = await Promise.all([getCurrentUser(), getActiveMembership()]);

  if (!organization) {
    redirect('/organizations/new');
  }

  const days = readSalesRange((await searchParams).days);
  const [week, trend, recent, events, attention] = await Promise.all([
    getOrganizationTrend(organization.id, WEEK),
    getOrganizationTrend(organization.id, days),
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
  const period = describeRange(days);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description={`Welcome back, ${firstName}. You're managing ${organization.name}.`}
        title={week ? salesSentence(week) : `Welcome, ${firstName}`}
      />

      {trend && (
        <KpiGroup columns={3}>
          <Kpi
            detail={rangeLabel(days)}
            label="Revenue"
            trend={
              trend.previous && (
                <TrendChip
                  current={trend.totals.gross.amountMinor}
                  period="the period before"
                  previous={trend.previous.gross.amountMinor}
                />
              )
            }
            value={formatMoney(trend.totals.gross)}
          >
            <Sparkline values={trend.points.map(({ gross }) => gross.amountMinor)} />
          </Kpi>
          <Kpi
            detail={rangeLabel(days)}
            label="Orders"
            trend={
              trend.previous && (
                <TrendChip
                  current={trend.totals.orders}
                  period="the period before"
                  previous={trend.previous.orders}
                />
              )
            }
            value={formatCount(trend.totals.orders)}
          >
            <Sparkline values={trend.points.map(({ orders }) => orders)} />
          </Kpi>
          <Kpi
            detail={rangeLabel(days)}
            label="Tickets and items sold"
            trend={
              trend.previous && (
                <TrendChip
                  current={trend.totals.items}
                  period="the period before"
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
        {trend && (
          <section aria-label="Sales over time" className="min-w-0 xl:col-span-2">
            <ListScope>
              <Panel action={<RangeTabs />} title="Sales">
                {trend.totals.orders === 0 ? (
                  <EmptyState isPlain icon={ChartAreaStacked} title={`No sales in ${period}`}>
                    Sales will chart here as they come in.
                  </EmptyState>
                ) : (
                  <SalesChart points={trend.points} />
                )}
              </Panel>
            </ListScope>
          </section>
        )}

        <div className={`flex min-w-0 flex-col gap-6 ${trend ? '' : 'xl:col-span-3'}`}>
          <Panel action={<ActionLink href="/events">All events</ActionLink>} title="Coming up">
            {upcoming.length === 0 ? (
              <EmptyState
                isPlain
                action={canEdit && <ButtonLink href="/events/new">Create event</ButtonLink>}
                icon={Calendar}
                size="sm"
                title="Nothing on sale yet"
              >
                Publish an event and it will appear here.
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
            <Panel title="Needs your attention">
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
                          {describeAttention(item)} · {item.eventName}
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
          action={recent.total > 0 && <ActionLink href="/orders">All orders</ActionLink>}
          title="Latest orders"
        >
          {recent.items.length === 0 ? (
            <EmptyState isPlain icon={Receipt} size="sm" title="No orders yet">
              Share an event’s link to start selling.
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
                        {formatDateTime(paidAt, { timeZone: HOME_TIME_ZONE })}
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
