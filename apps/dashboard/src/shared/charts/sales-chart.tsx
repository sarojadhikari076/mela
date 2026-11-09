'use client';

import { Skeleton } from '@heroui/react';
import { Segmented } from '@mela/ui';
import dynamic from 'next/dynamic';
import { useState } from 'react';

import {
  type ChartPoint,
  dayLabel,
  METRICS,
  type Metric,
  ORGANISER_METRICS,
} from './sales-metrics';

const CHART_HEIGHT = 240;

/**
 * Recharts is the heaviest dependency in the dashboard, and it was a static import in the first
 * load of `/`, `/finance`, an event's page and the platform console — the four pages with a chart
 * on them, one of which is where every organiser lands after signing in. Nothing needs it until
 * there is a plot to draw.
 *
 * `ssr: false` costs nothing that wasn't already the case: Recharts measures its container in the
 * browser, so this component always rendered a skeleton on the server and swapped it in on mount.
 * The skeleton below is the same one, now serving as the loading state as well.
 */
const SalesPlot = dynamic(() => import('./sales-plot').then(({ SalesPlot: plot }) => plot), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-md" />,
});

export type SalesChartProps = {
  points: readonly ChartPoint[];
  measures?: readonly Metric[];
};

export function SalesChart({ points, measures = ORGANISER_METRICS }: SalesChartProps) {
  const [metric, setMetric] = useState<Metric>('gross');
  /*
   * The area draws itself once, when the reader first sees it, and never again.
   *
   * Recharts replays its animation on every change to `data`, and this chart's data changes
   * whenever the measure is switched or a live update lands. Redrawing on a switch would be
   * noise over a rescaled axis — Revenue is in tens of thousands and Orders in hundreds, so the
   * second draw would not be the same chart growing, it would be a different one — and redrawing
   * on every live order would make the page restless. The first draw is the one that explains
   * anything: this is the shape of your sales.
   */
  const [hasDrawn, setHasDrawn] = useState(false);
  const { read, label } = METRICS[metric];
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
        <SalesPlot
          data={data}
          hasDrawn={hasDrawn}
          metric={metric}
          onDrawn={() => {
            setHasDrawn(true);
          }}
        />
      </div>
      {/*
        The table is wrapped rather than hidden itself. `sr-only` works by shrinking a box to 1px
        and clipping it, and a `<table>` does not obey either: `height` is only a minimum to table
        layout, which grows to fit its rows, and `overflow` on a table box does not clip them. So
        a month of sales stayed **744px tall** behind the chart, and because `sr-only` is also
        `position: absolute` that height went on contributing to the page's scroll -- 137px of
        blank under the last card on Finance, scrollable and empty. A `div` obeys both.
      */}
      <div className="sr-only">
        <table>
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
    </div>
  );
}
