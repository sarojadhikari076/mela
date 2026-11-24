import type { SalesSummary, SalesTrend, TicketTypeView } from '@mela/contracts';
import { formatCount, eventWhen, formatMoney, formatPercent } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';

import type { CapacityRow, describeCountdown } from '../../lib/event-summary';
import { Kpi, KpiGroup } from '../../shared/charts/kpi';
import { MeterBar, shareOf } from '../../shared/charts/meter-bar';
import { Sparkline } from '../../shared/charts/sparkline';

export type SoldKpiProps = { headline: CapacityRow | null };

function SoldKpi({ headline }: SoldKpiProps) {
  const t = useTranslations('eventDetail.kpis');

  return (
    <Kpi
      detail={
        headline
          ? t('soldDetail', { capacity: headline.capacity, name: headline.name })
          : t('noLimit')
      }
      label={t('sold')}
      trend={
        headline && (
          <span className="text-sm text-muted tabular-nums">
            {formatPercent(shareOf(headline.sold, headline.capacity))}
          </span>
        )
      }
      value={formatCount(headline?.sold ?? 0)}
    >
      {headline && <MeterBar max={headline.capacity} value={headline.sold} />}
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
  const t = useTranslations('eventDetail.kpis');
  const language = useLocale();

  return (
    <KpiGroup columns={sales ? 4 : 3}>
      {sales && (
        <Kpi
          detail={t('revenueDetail', {
            orders: sales.orderCount,
            receives: formatMoney(sales.organiserReceives),
          })}
          label={t('revenue')}
          value={formatMoney(sales.gross)}
        >
          {trend && <Sparkline values={trend.points.map(({ gross }) => gross.amountMinor)} />}
        </Kpi>
      )}
      <SoldKpi headline={headline} />
      <Kpi
        detail={t('leftDetail', { held: headline?.held ?? 0, onSale, total: live.length })}
        label={t('leftToSell')}
        value={formatCount(headline?.left ?? 0)}
      />
      <Kpi
        detail={eventWhen(startsAt, { timeZone, language }).text}
        label={countdown.label}
        value={countdown.value}
      />
    </KpiGroup>
  );
}
