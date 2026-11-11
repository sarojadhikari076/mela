import { formatPercent } from '@mela/i18n';

/**
 * How far a figure moved. Nothing to compare with shows nothing, not a made-up percentage. In a
 * module of its own, because the server's sentences use it too and `trend-chip.tsx` is a client
 * module, whose exports a server component can only render, never call.
 */
export function describeChange(current: number, previous: number) {
  if (previous === 0) {
    return null;
  }

  const change = (current - previous) / previous;

  return { isUp: change >= 0, percent: formatPercent(Math.abs(change)) };
}
