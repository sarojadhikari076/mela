import type { CurrencyCode } from '@mela/contracts';

import { CurrencyTabs } from './currency-tabs';
import { RangeTabs } from './range-tabs';

export type SalesControlsProps = {
  currency: CurrencyCode;
  currencies: readonly CurrencyCode[];
};

/** A sales chart's choices: which currency, only when there are several, and which range. */
export function SalesControls({ currency, currencies }: SalesControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <CurrencyTabs currencies={currencies} currency={currency} />
      <RangeTabs />
    </div>
  );
}
