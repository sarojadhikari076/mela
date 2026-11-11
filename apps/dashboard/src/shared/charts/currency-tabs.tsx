'use client';

import type { CurrencyCode } from '@mela/contracts';
import { Segmented } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { useList } from '../data/list-scope';

export type CurrencyTabsProps = {
  /** The currency the figures on screen are in. */
  currency: CurrencyCode;
  /** Every currency with sales, main one first, as the API listed them. */
  currencies: readonly CurrencyCode[];
};

/**
 * Which currency the figures are in, offered only when there is more than one. Two currencies are
 * never added (decision 431), so the reader chooses one; the main one needs nothing in the address,
 * and the choice lives there like the range, so a chart can be shared as it's seen.
 */
export function CurrencyTabs({ currency, currencies }: CurrencyTabsProps) {
  const t = useTranslations('charts');
  const { change } = useList();

  if (currencies.length < 2) {
    return null;
  }

  return (
    <Segmented
      label={t('currency')}
      options={currencies.map((code) => ({ id: code, label: code }))}
      value={currency}
      onChange={(next) => {
        change({ currency: next === currencies[0] ? null : next });
      }}
    />
  );
}
