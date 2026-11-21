import type { BookingMoney } from './booking-payments.js';
import { BASIS_POINTS } from './venues.js';

/** A share typed as a percentage, such as "60" or "33.33", in basis points. */
export const shareBpOf = (percent: string): number => Math.round(Number(percent) * 100);

/** Whether the payers' shares, typed as percentages, make the whole. */
export const sharesMakeWhole = (shares: readonly string[]): boolean =>
  shares.reduce((total, share) => total + shareBpOf(share), 0) === BASIS_POINTS;

/**
 * Each payer's share of an agreed schedule, from its instalments (decision 722), rounded so the
 * shares make the whole on the first payer: what a change of schedule starts from.
 */
export function payersOf(
  money: Pick<BookingMoney, 'instalments'>,
): { name: string; shareBp: number }[] {
  const total = money.instalments.reduce((sum, { amountMinor }) => sum + amountMinor, 0);
  const byPayer = new Map<string, number>();

  for (const { payer, amountMinor } of money.instalments) {
    byPayer.set(payer, (byPayer.get(payer) ?? 0) + amountMinor);
  }

  const payers = [...byPayer].map(([name, amount]) => ({
    name,
    shareBp: total === 0 ? 0 : Math.round((amount * BASIS_POINTS) / total),
  }));
  const [first] = payers;

  if (first) {
    first.shareBp += BASIS_POINTS - payers.reduce((sum, { shareBp }) => sum + shareBp, 0);
  }

  return payers;
}
