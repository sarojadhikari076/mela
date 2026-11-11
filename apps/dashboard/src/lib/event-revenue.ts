import type { Money } from '@mela/pricing';

type RevenueRow = { gross: Money };

/**
 * Finance's events, ranked by takings. Amounts in two currencies can't be ranked against each
 * other (decision 431), so the currency on screen comes first, then each other currency in code
 * order, each ranked by what buyers paid.
 */
export function rankByRevenue<Row extends RevenueRow>(rows: readonly Row[], shown: string): Row[] {
  return [...rows].sort((first, second) => {
    const firstShown = first.gross.currency === shown;

    if (firstShown !== (second.gross.currency === shown)) {
      return firstShown ? -1 : 1;
    }

    if (first.gross.currency !== second.gross.currency) {
      return first.gross.currency.localeCompare(second.gross.currency);
    }

    return second.gross.amountMinor - first.gross.amountMinor;
  });
}
