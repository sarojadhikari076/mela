'use client';

import { Skeleton } from '@heroui/react';
import { Segmented } from '@mela/ui';
import dynamic from 'next/dynamic';
import { useLocale, useTranslations } from 'next-intl';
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
 * Recharts is the heaviest dependency in the dashboard, and a static import would put it in the
 * first load of `/`, `/finance`, an event's page and the platform console — the four pages with a
 * chart on them, one of which is where every organiser lands after signing in. Nothing needs it
 * until there is a plot to draw.
 *
 * `ssr: false` costs nothing: Recharts measures its container in the browser, so the server could
 * only ever render a skeleton here. The skeleton below is that one, serving as the loading state as
 * well.
 */
const SalesPlot = dynamic(() => import('./sales-plot').then(({ SalesPlot: plot }) => plot), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-md" />,
});

export type SalesChartProps = {
  points: readonly ChartPoint[];
  /** What every amount in `points` is in. A chart never plots two (decision 431). */
  currency: string;
  measures?: readonly Metric[];
};

export function SalesChart({ points, currency, measures = ORGANISER_METRICS }: SalesChartProps) {
  const t = useTranslations('charts');
  const language = useLocale();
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
  const { read } = METRICS[metric];
  const data = points.map((point) => ({ date: point.date, value: read(point) }));

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label={t('measure')}
        options={measures.map((id) => ({ id, label: t(`metrics.${id}`) }))}
        value={metric}
        onChange={(next) => {
          setMetric(next as Metric);
        }}
      />
      <div style={{ height: CHART_HEIGHT }}>
        <SalesPlot
          currency={currency}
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
        a month of sales would stay **744px tall** behind the chart, and because `sr-only` is also
        `position: absolute` that height would add blank, scrollable space under the last card on
        the page. A `div` obeys both.
      */}
      <div className="sr-only">
        <table>
          <caption>{t('caption', { measure: t(`metrics.${metric}`) })}</caption>
          <tbody>
            {data
              .filter(({ value }) => value > 0)
              .map(({ date, value }) => (
                <tr key={date}>
                  <th scope="row">{dayLabel(date, language)}</th>
                  <td>{METRICS[metric].format(value, currency)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
