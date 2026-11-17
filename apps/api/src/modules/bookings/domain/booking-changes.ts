/**
 * The rules for changing a booking after it is agreed (doc 22, P1g; decisions 705 and 706), pure
 * over the terms the booking was accepted on and the money as plain numbers, so the step that
 * applies them, and P1f's payments, read the same answer. Each export is `@public` until P1g's
 * step imports it, after P1f is on `main`.
 */

const BASIS_POINTS = 10_000;
const MS_IN_A_DAY = 86_400_000;

/** A cancellation rule as the terms snapshot holds it: from `daysBefore` out, keep `keepBp`.
 * @public
 */
export type CancellationTier = { daysBefore: number; keepBp: number };

/** Whole calendar days from `today` to the function's day, both `YYYY-MM-DD`; negative after it.
 * @public
 */
export function daysLeft(today: string, functionDay: string): number {
  return Math.round(
    (Date.parse(`${functionDay}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / MS_IN_A_DAY,
  );
}

/**
 * The share of the total a cancellation keeps (decision 705). A tier applies from its days out:
 * of those the cancellation is at or beyond, the furthest one's share. Closer in than every tier,
 * and on the day, the nearest tier's share, since the terms keep more the closer it gets and say
 * no more. Terms with no tiers keep nothing.
 */
function shareKept(tiers: readonly CancellationTier[], days: number): number {
  const nearestFirst = tiers.toSorted((first, second) => first.daysBefore - second.daysBefore);
  const reached = nearestFirst.filter(({ daysBefore }) => daysBefore <= days);

  return (reached.at(-1) ?? nearestFirst[0])?.keepBp ?? 0;
}

/** @public */
export type CancellationArgs = {
  tiers: readonly CancellationTier[];
  totalMinor: number;
  paidMinor: number;
  daysLeft: number;
};

/** @public */
export type CancellationSettlement = {
  keepBp: number;
  /** The share of the total the terms keep, rounded up to the paisa. */
  keepMinor: number;
  /** What the venue keeps of what was paid: the share, or all that was paid when it is less. */
  keptMinor: number;
  /** What the venue owes back. */
  refundMinor: number;
  /** The share the family never paid, recorded and not collected. */
  unpaidMinor: number;
};

/** What a cancellation keeps and refunds, by the booking's own terms (decision 705).
 * @public
 */
export function cancellationSettlement({
  tiers,
  totalMinor,
  paidMinor,
  daysLeft: days,
}: CancellationArgs): CancellationSettlement {
  const keepBp = shareKept(tiers, days);
  const keepMinor = Math.ceil((totalMinor * keepBp) / BASIS_POINTS);
  const keptMinor = Math.min(keepMinor, paidMinor);

  return {
    keepBp,
    keepMinor,
    keptMinor,
    refundMinor: paidMinor - keptMinor,
    unpaidMinor: keepMinor - keptMinor,
  };
}

/** @public */
export type GuaranteeArgs = { daysLeft: number; guaranteeDays: number };

/**
 * Whether the plates may still change (decision 706): until the terms' final count is due, that
 * many days before the function, the day itself included. After it, the guarantee stands.
 * @public
 */
export function mayChangeGuarantee({ daysLeft: days, guaranteeDays }: GuaranteeArgs): boolean {
  return days >= guaranteeDays;
}
