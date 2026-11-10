import type { SalesSummary, SalesTrend, TicketTypeView } from '@mela/contracts';
import { formatCount, formatDateTime, formatMoney, formatPercent } from '@mela/i18n';

import type { CapacityRow, describeCountdown } from '../../lib/event-summary';
import { Kpi, KpiGroup } from '../../shared/charts/kpi';
import { Sparkline } from '../../shared/charts/sparkline';

export type SoldKpiProps = { headline: CapacityRow | null };

function SoldKpi({ headline }: SoldKpiProps) {
  return (
    <Kpi
      detail={
        headline
          ? `of ${formatCount(headline.capacity)} · ${headline.name}`
          : 'Add tickets to set a limit'
      }
      label="Sold"
      trend={
        headline && (
          <span className="text-sm text-muted tabular-nums">
            {formatPercent(headline.sold / headline.capacity)}
          </span>
        )
      }
      value={formatCount(headline?.sold ?? 0)}
    >
      {headline && (
        <span aria-hidden className="block h-1.5 overflow-hidden rounded-sm bg-default">
          <span
            className="block h-full bg-accent"
            style={{ width: `${String((headline.sold / headline.capacity) * 100)}%` }}
          />
        </span>
      )}
    </Kpi>
  );
}

export type EventOverviewKpisProps = {
  sales: SalesSummary | null;
  trend: SalesTrend | null;
  headline: CapacityRow | null;
  onSale: number;
  live: TicketTypeView[];
  countdown: ReturnType<typeof describeCountdown>;
  startsAt: string;
  timeZone: string;
};

export function EventOverviewKpis({
  sales,
  trend,
  headline,
  onSale,
  live,
  countdown,
  startsAt,
  timeZone,
}: EventOverviewKpisProps) {
  return (
    <KpiGroup columns={sales ? 4 : 3}>
      {sales && (
        <Kpi
          detail={`${formatCount(sales.orderCount)} ${sales.orderCount === 1 ? 'order' : 'orders'}, you receive ${formatMoney(sales.organiserReceives)}`}
          label="Revenue"
          value={formatMoney(sales.gross)}
        >
          {trend && <Sparkline values={trend.points.map(({ gross }) => gross.amountMinor)} />}
        </Kpi>
      )}
      <SoldKpi headline={headline} />
      <Kpi
        detail={`${formatCount(headline?.held ?? 0)} on hold · ${formatCount(onSale)} of ${formatCount(live.length)} tickets on sale`}
        label="Left to sell"
        value={formatCount(headline?.left ?? 0)}
      />
      <Kpi
        detail={formatDateTime(startsAt, { timeZone })}
        label={countdown.label}
        value={countdown.value}
      />
    </KpiGroup>
  );
}
