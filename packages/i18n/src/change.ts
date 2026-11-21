import { formatPercent } from './format.js';

/** How far a figure moved since the period before, as a direction and a percentage. */
export type Change = { isUp: boolean; percent: string };

/**
 * How far a figure moved. Nothing to compare with shows nothing, not a made-up percentage. The
 * dashboard's figures and sentences and Mela Business's Home say it alike (M5).
 */
export function describeChange(current: number, previous: number, locale?: string): Change | null {
  if (previous === 0) {
    return null;
  }

  const change = (current - previous) / previous;

  return { isUp: change >= 0, percent: formatPercent(Math.abs(change), locale) };
}
