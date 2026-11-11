import { ChartAreaStacked } from '@gravity-ui/icons';
import type { CurrencyCode } from '@mela/contracts';
import { EmptyState } from '@mela/ui';

import { ListScope } from '../data/list-scope';
import { Panel } from '../panel';

import { SalesChart } from './sales-chart';
import { SalesControls } from './sales-controls';
import type { ChartPoint } from './sales-metrics';

export type SalesPanelProps = {
  trend: {
    totals: { orders: number };
    points: readonly ChartPoint[];
    currency: CurrencyCode;
    currencies: readonly CurrencyCode[];
  };
  /** The range the tabs chose, in words: "the last 30 days". */
  period: string;
  description?: string;
  className?: string;
};

/** Sales over the chosen range, with the range's tabs, on the home page and an event's page. */
export function SalesPanel({ trend, period, description, className }: SalesPanelProps) {
  return (
    <section aria-label="Sales over time" className="min-w-0 xl:col-span-2">
      <ListScope>
        <Panel
          action={<SalesControls currencies={trend.currencies} currency={trend.currency} />}
          className={className}
          description={description}
          title="Sales"
        >
          {trend.totals.orders === 0 ? (
            <EmptyState isPlain icon={ChartAreaStacked} title={`No sales in ${period}`}>
              Sales will chart here as they come in.
            </EmptyState>
          ) : (
            <SalesChart currency={trend.currency} points={trend.points} />
          )}
        </Panel>
      </ListScope>
    </section>
  );
}
