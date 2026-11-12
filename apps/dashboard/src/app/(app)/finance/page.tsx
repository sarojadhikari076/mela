import { CreditCard } from '@gravity-ui/icons';
import { Heading } from '@heroui/react';
import { pageQuerySchema } from '@mela/contracts';
import { formatCount, formatMoney } from '@mela/i18n';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { EventRevenueTable } from '../../../components/orders/event-revenue-table';
import { FinanceDownload } from '../../../components/orders/finance-download';
import { FinanceHeader } from '../../../components/tax/finance-header';
import { rankByRevenue } from '../../../lib/event-revenue';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { describeRange, readCurrency, readSalesRange } from '../../../lib/sales-range';
import { getEventDirectory } from '../../../lib/server/event-directory';
import {
  getOrganizationSales,
  getOrganizationTrend,
  getSalesByEvent,
} from '../../../lib/server/sales';
import { getActiveMembership } from '../../../lib/server/session';
import { Kpi, KpiGroup } from '../../../shared/charts/kpi';
import { SalesChart } from '../../../shared/charts/sales-chart';
import { SalesControls } from '../../../shared/charts/sales-controls';
import { SalesCurrencyNote } from '../../../shared/charts/sales-currency-note';
import { TrendChip } from '../../../shared/charts/trend-chip';
import { ListScope } from '../../../shared/data/list-scope';
import { Panel } from '../../../shared/panel';
import { EmptySection, ForbiddenSection } from '../../../shared/shell/empty-section';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('finance');

  return { title: `${t('title')} · Mela` };
}

export type FinancePageProps = {
  searchParams: Promise<ListQuery & { days?: string | string[]; currency?: string | string[] }>;
};

export default async function FinancePage({ searchParams }: FinancePageProps) {
  const t = await getTranslations('finance');
  const title = t('title');
  const description = t('description');
  const organization = await getActiveMembership();
  const params = await searchParams;
  const days = readSalesRange(params.days);
  const currency = readCurrency(params.currency);
  // Revenue by event is a summary of what's already been fetched, and the figures are ranked
  // against the whole set, so the page is cut here rather than asked for: the API's own list is a
  // lookup the Events page reads too (doc 14).
  const window = readListParams(pageQuerySchema, params);
  const [sales, trend, byEvent, events] = organization
    ? await Promise.all([
        getOrganizationSales(organization.id, currency),
        getOrganizationTrend(organization.id, days, currency),
        getSalesByEvent(organization.id),
        getEventDirectory(organization.id),
      ])
    : [null, null, null, []];

  if (!organization || !sales || !trend || !byEvent) {
    return <ForbiddenSection description={description} emptyTitle={t('forbidden')} title={title} />;
  }

  // Nothing in any currency. One currency with no sales still shows, with the others to switch to.
  if (sales.currencies.length === 0) {
    return (
      <EmptySection
        description={description}
        emptyHint={t('emptyHint')}
        emptyTitle={t('emptyTitle')}
        icon={CreditCard}
        title={title}
      />
    );
  }

  const byId = new Map(events.map((event) => [event.id, event]));
  const ranked = rankByRevenue(
    byEvent.items.map((row) => {
      const event = byId.get(row.eventId);

      return { ...row, name: event?.name ?? t('archivedEvent'), slug: event?.slug ?? null };
    }),
    sales.currency,
  );
  const start = (window.page - 1) * window.pageSize;
  const rows = ranked.slice(start, start + window.pageSize);
  const charts = await getTranslations('charts');
  const period = describeRange(days, charts);
  const platformFee = {
    ...sales.gross,
    amountMinor: sales.gross.amountMinor - sales.organiserReceives.amountMinor,
  };

  return (
    <ListScope>
      <div className="flex flex-col gap-6">
        <FinanceHeader currency={organization.currency} description={description} title={title} />

        <SalesCurrencyNote own={organization.currency} sold={sales.currencies} />

        <KpiGroup columns={4}>
          <Kpi label={t('buyersPaid')} value={formatMoney(sales.gross)} detail={t('allTime')} />
          <Kpi
            detail={t('beforeProcessing')}
            label={t('youReceive')}
            value={formatMoney(sales.organiserReceives)}
          />
          <Kpi detail={t('allTime')} label={t('melaFees')} value={formatMoney(platformFee)} />
          <Kpi
            detail={t('ticketsAndItems', { count: sales.itemCount })}
            label={t('orders')}
            value={formatCount(sales.orderCount)}
          />
        </KpiGroup>

        <Panel
          action={<SalesControls currencies={trend.currencies} currency={trend.currency} />}
          description={
            <>
              {t('over', { amount: formatMoney(trend.totals.gross), period })}{' '}
              {trend.previous && (
                <TrendChip
                  current={trend.totals.gross.amountMinor}
                  period={charts('trendPeriod')}
                  previous={trend.previous.gross.amountMinor}
                />
              )}
            </>
          }
          title={t('sales')}
        >
          <SalesChart currency={trend.currency} points={trend.points} />
        </Panel>

        <section aria-label={t('revenue.label')} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Heading level={2} className="text-base font-semibold">
              {t('byEvent')}
            </Heading>
            <FinanceDownload organizationId={organization.id} />
          </div>
          <EventRevenueTable page={{ total: ranked.length, ...window }} rows={rows} />
        </section>
      </div>
    </ListScope>
  );
}
