import { ArrowDown, ArrowUp } from '@gravity-ui/icons';
import { formatPercent } from '@ticketpulse/i18n';

/** How far a figure moved. Nothing to compare with shows nothing, not a made-up percentage. */
export function describeChange(current: number, previous: number) {
  if (previous === 0) {
    return null;
  }

  const change = (current - previous) / previous;

  return { isUp: change >= 0, percent: formatPercent(Math.abs(change)) };
}

export type TrendChipProps = {
  current: number;
  previous: number;
  /** How the screen reader's sentence ends, such as "the previous 30 days". */
  period: string;
};

/** Carries its direction in an arrow and in words, so colour isn't doing it alone. */
export function TrendChip({ current, previous, period }: TrendChipProps) {
  const change = describeChange(current, previous);

  if (!change) {
    return null;
  }

  const { isUp, percent } = change;
  const Icon = isUp ? ArrowUp : ArrowDown;

  return (
    <span
      aria-label={`${isUp ? 'Up' : 'Down'} ${percent} on ${period}`}
      className={`inline-flex items-center gap-0.5 text-sm font-medium tabular-nums ${isUp ? 'text-success' : 'text-danger'}`}
      role="img"
    >
      <Icon aria-hidden className="size-3.5" />
      {percent}
    </span>
  );
}
