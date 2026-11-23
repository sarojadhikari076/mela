import type { FamilyBookingSummary } from '@mela/contracts';

/** A function done or called off is past, whatever its day says. */
const OVER = new Set<FamilyBookingSummary['status']>(['COMPLETED', 'CANCELLED']);

type Grouped<Function> = { upcoming: Function[]; past: Function[] };

/**
 * Functions coming up, the soonest first and those with no day yet last, then those past, the
 * latest first. `today` is Nepal's calendar day, as every function's day is the venue's.
 */
export function groupFunctions<Function extends FamilyBookingSummary>(
  functions: readonly Function[],
  today: string,
): Grouped<Function> {
  const isPast = ({ status, date }: Function) =>
    OVER.has(status) || (date !== null && date < today);
  const upcoming = functions
    .filter((each) => !isPast(each))
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
  const past = functions
    .filter((each) => isPast(each))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));

  return { upcoming, past };
}
