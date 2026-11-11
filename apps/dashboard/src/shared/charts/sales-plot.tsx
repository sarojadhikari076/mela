'use client';

import { DURATION } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useId } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { type ChartDatum, dayLabel, METRICS, type Metric } from './sales-metrics';

const MIN_TICK_GAP = 48;

type TooltipBody = {
  active?: boolean;
  payload?: readonly { value?: number | string; payload?: { date?: string } }[];
};

/** The value leads, because the reader already knows which series this is. */
function ChartTooltip({
  active,
  payload,
  metric,
  currency,
}: TooltipBody & { metric: Metric; currency: string }) {
  const language = useLocale();

  const point = payload?.[0];

  if (!active || !point) {
    return null;
  }

  return (
    <div className="flex flex-col gap-0.5 rounded-md bg-overlay px-3 py-2 shadow-overlay">
      <span className="text-sm font-semibold tabular-nums">
        {METRICS[metric].format(Number(point.value ?? 0), currency)}
      </span>
      <span className="text-xs text-muted">{dayLabel(point.payload?.date ?? '', language)}</span>
    </div>
  );
}

export type SalesPlotProps = {
  data: readonly ChartDatum[];
  metric: Metric;
  currency: string;
  /** Whether the area has already grown once. See `sales-chart.tsx` for why it only does so once. */
  hasDrawn: boolean;
  onDrawn: () => void;
};

/**
 * The plot, in a module of its own so that Recharts is a chunk the browser fetches when a chart is
 * on screen rather than part of the dashboard's first load. It is the heaviest dependency the
 * dashboard has, and the page every organiser lands on after signing in has a chart on it;
 * `sales-chart.tsx` loads this with `next/dynamic` behind the skeleton the chart shows anyway
 * while Recharts measures itself in the browser.
 */
export function SalesPlot({ data, metric, currency, hasDrawn, onDrawn }: SalesPlotProps) {
  const gradientId = useId();
  const t = useTranslations('charts');
  const language = useLocale();
  const { tick } = METRICS[metric];

  return (
    <ResponsiveContainer height="100%" width="100%">
      <AreaChart
        data={[...data]}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
        title={t('byDay', { measure: t(`metrics.${metric}`) })}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.18} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--separator)" strokeWidth={1} vertical={false} />
        <XAxis
          axisLine={false}
          dataKey="date"
          interval="preserveStartEnd"
          minTickGap={MIN_TICK_GAP}
          tick={{ fill: 'var(--muted)', fontSize: 12 }}
          tickFormatter={(date: string) => dayLabel(date, language)}
          tickLine={false}
          tickMargin={8}
        />
        <YAxis
          allowDecimals={false}
          axisLine={false}
          tick={{ fill: 'var(--muted)', fontSize: 12 }}
          tickFormatter={(value: number) => tick(value, currency)}
          tickLine={false}
          // Measured from the labels, because "£22K", "A$22K" and "Rs 2.2L" differ in width.
          width="auto"
        />
        {/*
          The tooltip stays still on purpose, which is a different decision from the area
          below: it follows the pointer along the series, and a tooltip easing after the
          pointer reads as lag rather than as motion explaining anything.
        */}
        <Tooltip
          content={<ChartTooltip currency={currency} metric={metric} />}
          cursor={{ stroke: 'var(--muted)', strokeWidth: 1 }}
          isAnimationActive={false}
        />
        <Area
          activeDot={{
            r: 4,
            fill: 'var(--accent)',
            stroke: 'var(--surface)',
            strokeWidth: 2,
          }}
          animationDuration={DURATION.deliberate}
          animationEasing="ease-out"
          dataKey="value"
          fill={`url(#${gradientId})`}
          // Recharts reads "auto" as not server-rendered and not reduced motion, so the
          // setting is honoured without us asking. Recharts' own default is 1500ms, which
          // is three times anything else here, so the duration comes from our scale.
          isAnimationActive={hasDrawn ? false : 'auto'}
          stroke="var(--accent)"
          strokeLinejoin="round"
          strokeWidth={2}
          type="monotone"
          onAnimationEnd={onDrawn}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
