import { Alert } from '@heroui/react';
import { CURRENCY_NAMES, type CurrencyCode } from '@mela/contracts';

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
  if (sold.length === 0 || sold.includes(own)) {
    return null;
  }

  const soldIn = sold.map((code) => CURRENCY_NAMES[code]).join(' and ');

  return (
    // Neutral, not the accent: an organiser's accent can be red, and this is not a problem.
    <Alert>
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>Your sales so far are in {soldIn}</Alert.Title>
        <Alert.Description>
          New events sell in {CURRENCY_NAMES[own]}, your organisation’s currency. Their sales will
          show here beside these, never converted.
        </Alert.Description>
      </Alert.Content>
    </Alert>
  );
}
