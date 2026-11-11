import { Alert } from '@heroui/react';
import type { CurrencyCode } from '@mela/contracts';
import { useTranslations } from 'next-intl';

export type SalesCurrencyNoteProps = {
  /** The organisation's own, which its new events sell in (decision 433). */
  own: CurrencyCode;
  /** Every currency with sales, most orders first. */
  sold: readonly CurrencyCode[];
};

/**
 * Said when there are sales, but none yet in the organisation's own currency: an organiser who
 * switched to rupees still sees pounds, because that is what they sold in, and nothing is ever
 * converted (decision 431). Without this the figures read as a setting that didn't take.
 */
export function SalesCurrencyNote({ own, sold }: SalesCurrencyNoteProps) {
  const t = useTranslations('charts');
  const names = useTranslations('currencies');

  if (sold.length === 0 || sold.includes(own)) {
    return null;
  }

  const soldIn = sold.map((code) => names(code)).join(t('and'));

  return (
    // Neutral, not the accent: an organiser's accent can be red, and this is not a problem.
    <Alert>
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{t('currencyNoteTitle', { currencies: soldIn })}</Alert.Title>
        <Alert.Description>{t('currencyNoteBody', { currency: names(own) })}</Alert.Description>
      </Alert.Content>
    </Alert>
  );
}
