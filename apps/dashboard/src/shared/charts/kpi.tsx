import { Card } from '@heroui/react';
import type { ReactNode } from 'react';

const COLUMNS = {
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
};

/** An odd figure out takes the whole last row, so three or five leave no empty cell. */
const TWO_ON_A_PHONE =
  'grid-cols-2 max-lg:[&>*:nth-child(n+3)]:border-t max-lg:[&>*:nth-child(odd)]:border-r max-lg:[&>*:last-child:nth-child(odd)]:col-span-2 max-lg:[&>*:last-child:nth-child(odd)]:border-r-0';
const ONE_ON_A_PHONE =
  'grid-cols-1 max-sm:[&>*+*]:border-t sm:grid-cols-2 sm:max-lg:[&>*:nth-child(n+3)]:border-t sm:max-lg:[&>*:nth-child(odd)]:border-r sm:max-lg:[&>*:last-child:nth-child(odd)]:col-span-2 sm:max-lg:[&>*:last-child:nth-child(odd)]:border-r-0';

export type KpiGroupProps = {
  columns: keyof typeof COLUMNS;
  /** One figure a row on a phone, for amounts too long to sit two abreast, such as rupees in lakh. */
  isStacked?: boolean;
  children: ReactNode;
};

/** Figures that belong together share one divided card, two by two on a phone (doc 04). */
export function KpiGroup({ columns, isStacked = false, children }: KpiGroupProps) {
  return (
    <Card className="overflow-hidden p-0">
      <dl
        className={`grid ${isStacked ? ONE_ON_A_PHONE : TWO_ON_A_PHONE} lg:[&>*+*]:border-l [&>*]:border-separator ${COLUMNS[columns]}`}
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
    // A container, so the figure is sized by the cell it is in: a rupee total in lakh is thirteen
    // characters, which at full size ran out of a phone's half-width cell.
    <div className="@container flex min-w-0 flex-col gap-1 p-5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-1">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-display text-[clamp(1.125rem,12cqi,1.5rem)] font-semibold tracking-tight whitespace-nowrap tabular-nums">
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
