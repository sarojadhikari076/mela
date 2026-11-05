import { CreditCard } from '@gravity-ui/icons';
import { formatCount, formatMoney } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { EventRevenueTable } from '../../../components/orders/event-revenue-table';
import { FinanceDownload } from '../../../components/orders/finance-download';
import { describeRange, readSalesRange } from '../../../lib/sales-range';
import {
  getActiveMembership,
  getEventDirectory,
  getOrganizationSales,
  getOrganizationTrend,
  getSalesByEvent,
} from '../../../lib/server/session';
import { Kpi, KpiGroup } from '../../../shared/charts/kpi';
import { RangeTabs } from '../../../shared/charts/range-tabs';
import { SalesChart } from '../../../shared/charts/sales-chart';
import { TrendChip } from '../../../shared/charts/trend-chip';
import { ListScope } from '../../../shared/data/list-scope';
import { Panel } from '../../../shared/panel';
import { EmptySection, ForbiddenSection } from '../../../shared/shell/empty-section';
import { PageHeader } from '../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Finance · TicketPulse' };

const TITLE = 'Finance';
const DESCRIPTION = 'Track sales, fees and what reaches your bank.';

export type FinancePageProps = {
  searchParams: Promise<{ days?: string | string[] }>;
};

export default async function FinancePage({ searchParams }: FinancePageProps) {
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

  const events = await getEventDirectory(organization.id);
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
