import { formatAmount, parseAmount } from '@mela/pricing';

/** An amount for a field, as a person types one: "80000", or "1950.50" where there are paisa. */
export const amountText = (amountMinor: number) => formatAmount(amountMinor).replace(/\.00$/, '');

/** A whole count typed in a field, or null for one left empty or not a whole number. */
export function countOf(text: string): number | null {
  const trimmed = text.trim();

  return /^\d+$/.test(trimmed) ? Number(trimmed) : null;
}

/** What an amount field holds in minor units, nought for one left empty. */
export const minorOf = (text: string) => parseAmount(text) ?? 0;
