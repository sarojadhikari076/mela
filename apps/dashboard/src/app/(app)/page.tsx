import { Calendar } from '@gravity-ui/icons';
import { includesLine, roleCan, type SalesTrend } from '@mela/contracts';
import { formatCount, formatMoney } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import { redirect } from 'next/navigation';
import { getTimeZone, getTranslations } from 'next-intl/server';

import { ForwardBookView } from '../../components/bookings/forward-book';
import { AttentionPanel, LatestOrders, UpcomingEvent } from '../../components/home/home-panels';
import { GetStarted } from '../../components/onboarding/get-started';
import { requestTime } from '../../lib/event-summary';
import { describeRange, rangeLabel, readCurrency, readSalesRange } from '../../lib/sales-range';
import { getEventDirectory } from '../../lib/server/event-directory';
import { getForwardBook } from '../../lib/server/forward-book';
import { getOrganizationTrend } from '../../lib/server/sales';
import {
  getActiveMembership,
  getAttention,
  getCurrentUser,
  getMemberships,
  getOrganizationOrders,
} from '../../lib/server/session';
import { ActionLink } from '../../shared/action-link';
import { ButtonLink } from '../../shared/button-link';
import { describeChange } from '../../shared/charts/describe-change';
import { Kpi, KpiGroup } from '../../shared/charts/kpi';
import { SalesCurrencyNote } from '../../shared/charts/sales-currency-note';
import { SalesPanel } from '../../shared/charts/sales-panel';
import { Sparkline } from '../../shared/charts/sparkline';
import { TrendChip } from '../../shared/charts/trend-chip';
import { Panel } from '../../shared/panel';
import { PageHeader } from '../../shared/shell/page-header';
import { OverviewTemplate } from '../../shared/templates/overview-template';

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

/** The three figures over the chart, each with the series its sparkline draws. */
function figures({ totals, previous, points }: SalesTrend) {
  return [
    {
      label: 'revenue',
      value: formatMoney(totals.gross),
      current: totals.gross.amountMinor,
      previous: previous?.gross.amountMinor ?? null,
      series: points.map(({ gross }) => gross.amountMinor),
    },
    {
      label: 'orders',
      value: formatCount(totals.orders),
      current: totals.orders,
      previous: previous?.orders ?? null,
      series: points.map(({ orders }) => orders),
    },
    {
      label: 'itemsSold',
      value: formatCount(totals.items),
      current: totals.items,
      previous: previous?.items ?? null,
      series: points.map(({ items }) => items),
    },
  ] as const;
}

export type DashboardPageProps = {
  searchParams: Promise<{ days?: string | string[]; currency?: string | string[] }>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const [user, organization] = await Promise.all([getCurrentUser(), getActiveMembership()]);

  if (!organization) {
    redirect('/organizations/new');
  }

  const t = await getTranslations('home');
  const firstName = user?.name.split(/\s+/)[0] ?? '';

  // A venue that sells no tickets has no sales to chart: its home is the forward book (679).
  if (!includesLine(organization.offers, 'tickets')) {
    const book = await getForwardBook(organization.id);

    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          description={t('venueLead', { organisation: organization.name })}
          title={t('welcome', { name: firstName })}
        />
        {user && <GetStarted hasEvent={false} organization={organization} user={user} />}
        {book && <ForwardBookView book={book} />}
      </div>
    );
  }

  const params = await searchParams;
  const nav = await getTranslations('nav');
  const charts = await getTranslations('charts');
  const timeZone = await getTimeZone();
  const days = readSalesRange(params.days);
  const currency = readCurrency(params.currency);
  const [week, trend, recent, events, attention, memberships] = await Promise.all([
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
    getMemberships(),
  ]);
  const now = requestTime();
  const upcoming = events
    .filter(({ status, endsAt }) => status === 'PUBLISHED' && Date.parse(endsAt) > now)
    .toSorted((first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt))
    .slice(0, UPCOMING_SHOWN);
  const canEdit = roleCan(organization.role, 'write', 'Event');
  const period = describeRange(days, charts);
  // No order yet, in any currency: a new organisation, shown the way to its first sale.
  const isNew = recent?.total === 0;
  const sales = isNew ? null : trend;

  return (
    <OverviewTemplate
      aside={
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
      }
      header={
        <>
          {/* The switcher names the organisation; the lead repeats it only when there are several. */}
          <PageHeader
            {...(memberships.length > 1 && {
              description: t('managing', { organisation: organization.name }),
            })}
            title={week && !isNew ? salesSentence(week, t) : t('welcome', { name: firstName })}
          />
          {/* Until a first order, the way to one stands where the charts would be empty. */}
          {isNew && user && (
            <GetStarted hasEvent={events.length > 0} organization={organization} user={user} />
          )}
          {sales && <SalesCurrencyNote own={organization.currency} sold={sales.currencies} />}
        </>
      }
      kpis={
        sales && (
          <KpiGroup columns={3}>
            {figures(sales).map(({ label, value, current, previous, series }) => (
              <Kpi
                key={label}
                detail={rangeLabel(days, charts)}
                label={t(label)}
                trend={
                  previous !== null && (
                    <TrendChip
                      current={current}
                      period={charts('trendPeriod')}
                      previous={previous}
                    />
                  )
                }
                value={value}
              >
                <Sparkline values={series} />
              </Kpi>
            ))}
          </KpiGroup>
        )
      }
      main={sales && <SalesPanel period={period} trend={sales} />}
      {...(attention.length > 0 && { attention: <AttentionPanel items={attention} /> })}
    >
      {recent && recent.items.length > 0 && (
        <LatestOrders hasOneEvent={events.length === 1} orders={recent.items} timeZone={timeZone} />
      )}
    </OverviewTemplate>
  );
}
