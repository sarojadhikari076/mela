/** The share of `max` that `value` is, held to 0..1, and 0 when there is no `max` (decision 1069). */
export function shareOf(value: number, max: number): number {
  return max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
}

export type MeterBarProps = { value: number; max: number; className?: string };

/**
 * A thin bar under or beside a figure that already says its numbers, such as tickets sold of the
 * capacity: hidden from screen readers, which hear the figure. One component, so every bar is the
 * same height, colour and corner, and none divides by a capacity of nought.
 */
export function MeterBar({ value, max, className = '' }: MeterBarProps) {
  return (
    <span aria-hidden className={`block h-1.5 overflow-hidden rounded-sm bg-default ${className}`}>
      <span
        className="block h-full bg-accent"
        style={{ width: `${String(shareOf(value, max) * 100)}%` }}
      />
    </span>
  );
}
