import type { SalesSummary, SalesTrend, TicketTypeView } from '@mela/contracts';
import { formatCount, formatEventWhen, formatMoney, formatPercent } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';

import type { CapacityRow, describeCountdown } from '../../lib/event-summary';
import { Kpi, KpiGroup } from '../../shared/charts/kpi';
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
  const t = useTranslations('eventDetail.kpis');
  const language = useLocale();

  return (
    <KpiGroup columns={sales ? 4 : 3}>
      {sales && (
        <Kpi
          detail={[
            t('revenueDetail', {
              orders: sales.orderCount,
              receives: formatMoney(sales.organiserReceives),
            }),
            // Paid messages come off the payout, so they sit beside what the organiser receives.
            ...(sales.messages && sales.messages.sent > 0
              ? [
                  t('smsCharge', {
                    count: sales.messages.sent,
                    amount: formatMoney(sales.messages.charge),
                  }),
                ]
              : []),
          ].join(' · ')}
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
        detail={formatEventWhen(startsAt, { timeZone, language })}
        label={countdown.label}
        value={countdown.value}
      />
    </KpiGroup>
  );
}
