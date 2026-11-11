import { DEFAULT_CURRENCY } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import type { Money } from '@mela/pricing';

/**
 * Amounts in several currencies side by side, "£82.60 · A$99.00", because two currencies can't be
 * added (decision 431). The API sends them main currency first. Nothing sold reads as a zero, in
 * the default currency, as a single amount did.
 */
export function formatAmounts(amounts: readonly Money[]): string {
  if (amounts.length === 0) {
    return formatMoney({ amountMinor: 0, currency: DEFAULT_CURRENCY });
  }

  return amounts.map((amount) => formatMoney(amount)).join(' · ');
}
