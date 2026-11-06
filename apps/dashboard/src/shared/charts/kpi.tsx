import { Card } from '@heroui/react';
import type { ReactNode } from 'react';

const COLUMNS = {
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
};

export type KpiGroupProps = {
  columns: keyof typeof COLUMNS;
  children: ReactNode;
};

/** Figures that belong together share one divided card, two by two on a phone (doc 04). */
export function KpiGroup({ columns, children }: KpiGroupProps) {
  return (
    <Card className="overflow-hidden p-0">
      <dl
        className={`grid grid-cols-2 max-lg:[&>*:nth-child(n+3)]:border-t max-lg:[&>*:nth-child(odd)]:border-r lg:[&>*+*]:border-l [&>*]:border-separator ${COLUMNS[columns]}`}
      >
        {children}
      </dl>
    </Card>
  );
}

export type KpiProps = {
  label: string;
  /** A string for a figure that only changes with the page, or `AnimatedNumber` for one that
   * changes under the reader: a range they picked, or an order arriving while they watch. */
  value: ReactNode;
  detail?: ReactNode;
  trend?: ReactNode;
  /** A sparkline or meter, under the figure. */
  children?: ReactNode;
};

export function Kpi({ label, value, detail, trend, children }: KpiProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1 p-5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-1">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-display text-2xl font-semibold tracking-tight tabular-nums">
            {value}
          </span>
          {trend}
        </span>
        {detail && <span className="text-sm text-muted">{detail}</span>}
        {children && <span className="block pt-2">{children}</span>}
      </dd>
    </div>
  );
}
