import { DEFAULT_CURRENCY, type CurrencyCode } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import type { FeeSchedule } from '@mela/pricing';

/** An amount as the marketing pages write it, in any currency an event can sell in. */
export const money = (amountMinor: number, currency: CurrencyCode) =>
  formatMoney({ amountMinor, currency });

/**
 * A fee as a price list writes it: "5%" for the rupee, "1.5% + 35p" in the UK, "1.5% + A$0.65" in
 * Australia. Pence are written as pence because that is how a UK price list says them; the pound is
 * the platform's default currency.
 */
export function feeText({ percentBp, fixedMinor }: FeeSchedule, currency: CurrencyCode): string {
  const percent = `${String(percentBp / 100)}%`;

  if (fixedMinor === 0) {
    return percent;
  }

  const fixed =
    currency === DEFAULT_CURRENCY && fixedMinor < 100
      ? `${String(fixedMinor)}p`
      : money(fixedMinor, currency);

  return `${percent} + ${fixed}`;
}
