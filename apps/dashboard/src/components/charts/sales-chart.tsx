'use client';

import { Skeleton } from '@heroui/react';
import type { SalesPoint } from '@ticketpulse/contracts';
import { formatCount, formatDayMonth, formatMoney, formatMoneyCompact } from '@ticketpulse/i18n';
import { Segmented } from '@ticketpulse/ui';
import { useId, useState, useSyncExternalStore } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const CHART_HEIGHT = 240;
const Y_AXIS_WIDTH = 44;
const MIN_TICK_GAP = 48;

const CURRENCY = 'GBP';
const money = (amountMinor: number) => ({ amountMinor, currency: CURRENCY });

const count = (value: number) => formatCount(value);

/** The platform console adds its own revenue, and has no items to count. */
type ChartPoint = Pick<SalesPoint, 'date' | 'orders' | 'gross'> & {
  items?: number;
  platformFee?: { amountMinor: number };
};

const METRICS = {
  gross: {
    label: 'Revenue',
    read: ({ gross }: ChartPoint) => gross.amountMinor,
    format: (value: number) => formatMoney(money(value)),
    tick: (value: number) => formatMoneyCompact(money(value)),
  },
  orders: {
    label: 'Orders',
    read: ({ orders }: ChartPoint) => orders,
    format: count,
    tick: count,
  },
  items: {
    label: 'Sold',
    read: ({ items }: ChartPoint) => items ?? 0,
    format: count,
    tick: count,
  },
  platformFee: {
    label: 'Our fees',
    read: ({ platformFee }: ChartPoint) => platformFee?.amountMinor ?? 0,
    format: (value: number) => formatMoney(money(value)),
    tick: (value: number) => formatMoneyCompact(money(value)),
  },
};

type Metric = keyof typeof METRICS;

const ORGANISER_METRICS: Metric[] = ['gross', 'orders', 'items'];

/** A calendar date has no time, so it's read at noon UTC, where no timezone can move it. */
const dayLabel = (date: string) => formatDayMonth(`${date}T12:00:00.000Z`, { timeZone: 'UTC' });

type TooltipBody = {
  active?: boolean;
  payload?: readonly { value?: number | string; payload?: { date?: string } }[];
};

/** The value leads, because the reader already knows which series this is. */
function ChartTooltip({ active, payload, metric }: TooltipBody & { metric: Metric }) {
  const point = payload?.[0];

  if (!active || !point) {
    return null;
  }

  return (
    <div className="flex flex-col gap-0.5 rounded-md bg-overlay px-3 py-2 shadow-overlay">
      <span className="text-sm font-semibold tabular-nums">
        {METRICS[metric].format(Number(point.value ?? 0))}
      </span>
      <span className="text-xs text-muted">{dayLabel(point.payload?.date ?? '')}</span>
    </div>
  );
}

const subscribeToNothing = () => () => undefined;

/** Recharts measures itself in the browser, so the server keeps its space with a placeholder. */
const useIsMounted = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

export function SalesChart({
  points,
  measures = ORGANISER_METRICS,
}: {
  points: readonly ChartPoint[];
  measures?: readonly Metric[];
}) {
  const [metric, setMetric] = useState<Metric>('gross');
  const gradientId = useId();
  const isMounted = useIsMounted();
  const { read, tick, label } = METRICS[metric];
  const data = points.map((point) => ({ date: point.date, value: read(point) }));

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label="Measure"
        options={measures.map((id) => ({ id, label: METRICS[id].label }))}
        value={metric}
        onChange={(next) => {
          setMetric(next as Metric);
        }}
      />
      <div style={{ height: CHART_HEIGHT }}>
        {isMounted ? (
          <ResponsiveContainer height="100%" width="100%">
            <AreaChart
              data={data}
              margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              title={`${label} by day`}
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
                tickFormatter={dayLabel}
                tickLine={false}
                tickMargin={8}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tick={{ fill: 'var(--muted)', fontSize: 12 }}
                tickFormatter={tick}
                tickLine={false}
                width={Y_AXIS_WIDTH}
              />
              <Tooltip
                content={<ChartTooltip metric={metric} />}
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
                dataKey="value"
                fill={`url(#${gradientId})`}
                isAnimationActive={false}
                stroke="var(--accent)"
                strokeLinejoin="round"
                strokeWidth={2}
                type="monotone"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <Skeleton className="h-full w-full rounded-md" />
        )}
      </div>
      <table className="sr-only">
        <caption>{label} by day. Quiet days are left out.</caption>
        <tbody>
          {data
            .filter(({ value }) => value > 0)
            .map(({ date, value }) => (
              <tr key={date}>
                <th scope="row">{dayLabel(date)}</th>
                <td>{METRICS[metric].format(value)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
