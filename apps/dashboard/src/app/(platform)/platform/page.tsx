import { CircleCheck, TriangleExclamation } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { formatCount, formatMoney } from '@mela/i18n';
import type { Route } from 'next';
import NextLink from 'next/link';

import { ATTENTION } from '../../../lib/labels/platform-labels';
import { readCurrency } from '../../../lib/sales-range';
import { getPlatformOverview } from '../../../lib/server/platform';
import { CurrencyTabs } from '../../../shared/charts/currency-tabs';
import { Kpi, KpiGroup } from '../../../shared/charts/kpi';
import { SalesChart } from '../../../shared/charts/sales-chart';
import { TrendChip } from '../../../shared/charts/trend-chip';
import { ListScope } from '../../../shared/data/list-scope';
import { Panel } from '../../../shared/panel';
import { PageHeader } from '../../../shared/shell/page-header';

const PERIOD = 'the 30 days before';

export type PlatformOverviewPageProps = {
  searchParams: Promise<{ currency?: string | string[] }>;
};

export default async function PlatformOverviewPage({ searchParams }: PlatformOverviewPageProps) {
  const overview = await getPlatformOverview(readCurrency((await searchParams).currency));
  const { counts, last30Days, previous30Days, allTime } = overview;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description="How Mela is doing, across every organisation, over the last 30 days."
        title="Platform overview"
      />

      <KpiGroup columns={4}>
        <Kpi
          detail={`${formatMoney(allTime.gross)} all time`}
          label="Buyers paid"
          trend={
            <TrendChip
              current={last30Days.gross.amountMinor}
              period={PERIOD}
              previous={previous30Days.gross.amountMinor}
            />
          }
          value={formatMoney(last30Days.gross)}
        />
        <Kpi
          detail={`${formatMoney(allTime.platformFee)} all time`}
          label="Our fees"
          trend={
            <TrendChip
              current={last30Days.platformFee.amountMinor}
              period={PERIOD}
              previous={previous30Days.platformFee.amountMinor}
            />
          }
          value={formatMoney(last30Days.platformFee)}
        />
        <Kpi
          detail={`${formatCount(counts.ticketsIssued)} valid tickets`}
          label="Orders"
          trend={
            <TrendChip
              current={last30Days.orders}
              period={PERIOD}
              previous={previous30Days.orders}
            />
          }
          value={formatCount(last30Days.orders)}
        />
        <Kpi
          detail={`of ${formatCount(counts.organizations)}, ${formatCount(counts.suspendedOrganizations)} suspended`}
          label="Organisations selling"
          value={formatCount(counts.activeOrganizations)}
        />
      </KpiGroup>

      <div className="grid gap-6 lg:grid-cols-3">
        <ListScope>
          <Panel
            action={<CurrencyTabs currencies={overview.currencies} currency={overview.currency} />}
            className="lg:col-span-2"
            description="Paid orders, less refunds, by day in London"
            title="Sales"
          >
            <SalesChart
              currency={overview.currency}
              measures={['gross', 'platformFee', 'orders']}
              points={overview.trend}
            />
          </Panel>
        </ListScope>

        <Panel title="Needs attention">
          {overview.attention.length === 0 ? (
            <Paragraph size="sm" className="flex items-center gap-2 text-muted">
              <CircleCheck aria-hidden className="size-4 text-success" />
              Nothing needs anyone right now.
            </Paragraph>
          ) : (
            <ul className="flex flex-col gap-3">
              {overview.attention.map(({ kind, count }) => (
                <li key={kind} className="flex items-start gap-2 text-sm">
                  <TriangleExclamation
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-warning"
                  />
                  <NextLink className="hover:underline" href={ATTENTION[kind].href}>
                    {ATTENTION[kind].label(count)}
                  </NextLink>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel description="By what buyers paid in the last 30 days" title="Top organisations">
          {overview.topOrganizations.length === 0 ? (
            <Paragraph size="sm" className="text-muted">
              No sales in the last 30 days.
            </Paragraph>
          ) : (
            <ol className="flex flex-col divide-y divide-separator">
              {overview.topOrganizations.map(({ id, name, gross, orders }, index) => (
                <li key={id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="w-5 text-muted tabular-nums">{index + 1}</span>
                  <NextLink
                    className="min-w-0 flex-1 truncate font-medium hover:underline"
                    href={`/platform/organizations/${id}` as Route}
                  >
                    {name}
                  </NextLink>
                  <span className="shrink-0 text-muted tabular-nums max-sm:hidden">
                    {formatCount(orders)} orders
                  </span>
                  <span className="shrink-0 text-end tabular-nums sm:w-24">
                    {formatMoney(gross)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="The platform">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
            {[
              [
                'People',
                formatCount(counts.users),
                `${formatCount(counts.newUsers)} joined in 30 days`,
              ],
              [
                'Organisations',
                formatCount(counts.organizations),
                `${formatCount(counts.activeOrganizations)} sold in 30 days`,
              ],
              [
                'Events on sale',
                formatCount(counts.publishedEvents),
                `${formatCount(counts.upcomingEvents)} still to come`,
              ],
              ['Orders, all time', formatCount(allTime.orders), formatMoney(allTime.gross)],
            ].map(([label, value, detail]) => (
              <div key={label} className="flex flex-col gap-0.5">
                <dt className="text-muted">{label}</dt>
                <dd className="font-display text-xl font-semibold tabular-nums">{value}</dd>
                <dd className="text-xs text-muted">{detail}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </div>
  );
}
