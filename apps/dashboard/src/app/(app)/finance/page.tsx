import { CreditCard } from '@gravity-ui/icons';
import { formatCount, formatMoney } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { Kpi, KpiGroup } from '../../../components/charts/kpi';
import { RangeTabs } from '../../../components/charts/range-tabs';
import { SalesChart } from '../../../components/charts/sales-chart';
import { TrendChip } from '../../../components/charts/trend-chip';
import { ListScope } from '../../../components/data/list-scope';
import { EventRevenueTable } from '../../../components/orders/event-revenue-table';
import { FinanceDownload } from '../../../components/orders/finance-download';
import { Panel } from '../../../components/panel';
import { EmptySection, ForbiddenSection } from '../../../components/shell/empty-section';
import { PageHeader } from '../../../components/shell/page-header';
import { describeRange, readSalesRange } from '../../../lib/sales-range';
import {
  getActiveMembership,
  getEvents,
  getOrganizationSales,
  getOrganizationTrend,
  getSalesByEvent,
} from '../../../lib/session';

export const metadata: Metadata = { title: 'Finance · TicketPulse' };

const TITLE = 'Finance';
const DESCRIPTION = 'Track sales, fees and what reaches your bank.';
const EVENT_LOOKUP_LIMIT = 100;

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string | string[] }>;
}) {
  const organization = await getActiveMembership();
  const days = readSalesRange((await searchParams).days);
  const [sales, trend, byEvent] = organization
    ? await Promise.all([
        getOrganizationSales(organization.id),
        getOrganizationTrend(organization.id, days),
        getSalesByEvent(organization.id),
      ])
    : [null, null, null];

  if (!organization || !sales || !trend || !byEvent) {
    return (
      <ForbiddenSection
        description={DESCRIPTION}
        emptyTitle="Your role can't see sales"
        title={TITLE}
      />
    );
  }

  if (sales.orderCount === 0) {
    return (
      <EmptySection
        description={DESCRIPTION}
        emptyHint="Sales and payouts will appear here after your first order."
        emptyTitle="No sales yet"
        icon={CreditCard}
        title={TITLE}
      />
    );
  }

  const { items: events } = await getEvents(organization.id, {
    page: 1,
    pageSize: EVENT_LOOKUP_LIMIT,
    sort: 'startsAt',
    dir: 'desc',
  });
  const byId = new Map(events.map((event) => [event.id, event]));
  const rows = byEvent.items
    .map((row) => {
      const event = byId.get(row.eventId);

      return { ...row, name: event?.name ?? 'Archived event', slug: event?.slug ?? null };
    })
    .sort((first, second) => second.gross.amountMinor - first.gross.amountMinor);
  const period = describeRange(days);
  const platformFee = {
    ...sales.gross,
    amountMinor: sales.gross.amountMinor - sales.organiserReceives.amountMinor,
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={TITLE} description={DESCRIPTION} />

      <KpiGroup columns={4}>
        <Kpi label="Buyers paid" value={formatMoney(sales.gross)} detail="All time" />
        <Kpi
          detail="Stripe's processing fee comes off this"
          label="You receive"
          value={formatMoney(sales.organiserReceives)}
        />
        <Kpi detail="All time" label="TicketPulse fees" value={formatMoney(platformFee)} />
        <Kpi
          detail={`${formatCount(sales.itemCount)} tickets and items`}
          label="Orders"
          value={formatCount(sales.orderCount)}
        />
      </KpiGroup>

      <ListScope>
        <Panel
          action={<RangeTabs />}
          description={
            <>
              {formatMoney(trend.totals.gross)} over {period}{' '}
              {trend.previous && (
                <TrendChip
                  current={trend.totals.gross.amountMinor}
                  period="the period before"
                  previous={trend.previous.gross.amountMinor}
                />
              )}
            </>
          }
          title="Sales"
        >
          <SalesChart points={trend.points} />
        </Panel>
      </ListScope>

      <section aria-label="Revenue by event" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">By event</h2>
          <FinanceDownload organizationId={organization.id} />
        </div>
        <EventRevenueTable rows={rows} />
      </section>
    </div>
  );
}
