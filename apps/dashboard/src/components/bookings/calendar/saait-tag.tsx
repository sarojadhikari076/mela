import type { ReactNode } from 'react';

export type SaaitTagProps = { children: ReactNode; className?: string };

/**
 * "Saait" beside a day's number: smaller than a chip, so it fits a month cell and a phone's day
 * strip, in the warning tone a saait day's scarcity earns (decision 821).
 */
export function SaaitTag({ children, className = '' }: SaaitTagProps) {
  return (
    <span
      className={`shrink-0 rounded-[3px] bg-warning-soft px-1 py-px text-[0.6875rem] leading-tight font-medium whitespace-nowrap text-warning-soft-foreground ${className}`}
    >
      {children}
    </span>
  );
}
