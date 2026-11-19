import type { SlotState } from '@mela/contracts';

/**
 * A slot's mark in the month grid and the halls timeline (decision 821). Each state is a shape as
 * well as a colour, so the grid reads in greyscale and to someone who can't tell amber from grey:
 * free is an empty outline, held is hatched, booked is solid, taken by a shared hall is a grey dot screen.
 * A booking that has happened draws as booked; the past day around it is what fades.
 */
const MARKS: Record<SlotState, string> = {
  FREE: 'border border-muted/45',
  HELD: 'border border-warning bg-warning-soft [background-image:repeating-linear-gradient(135deg,var(--warning)_0_1px,transparent_1px_3px)]',
  CONFIRMED: 'bg-foreground/80',
  COMPLETED: 'bg-foreground/80',
  BLOCKED:
    'bg-default [background-image:radial-gradient(var(--muted)_0.75px,transparent_1px)] [background-size:3px_3px]',
};

const SIZES = { sm: 'size-2.5 rounded-[2px]', md: 'size-4 rounded-[3px]' } as const;

export type SlotMarkProps = { state: SlotState; size?: keyof typeof SIZES };

/** Drawn only: the cell or row it sits in says the state in words. */
export function SlotMark({ state, size = 'sm' }: SlotMarkProps) {
  return <span aria-hidden className={`inline-block shrink-0 ${SIZES[size]} ${MARKS[state]}`} />;
}

/** The four marks the legend explains; done reads as booked. */
export const LEGEND_STATES = [
  'FREE',
  'HELD',
  'CONFIRMED',
  'BLOCKED',
] as const satisfies readonly SlotState[];
