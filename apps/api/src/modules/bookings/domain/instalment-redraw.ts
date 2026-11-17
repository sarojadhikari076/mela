import type { ScheduledInstalment } from './instalment-dues.js';
import { instalmentSchedule, type Instalment, type Payer } from './instalment-schedule.js';

const BASIS_POINTS = 10_000;
const DAY_MS = 86_400_000;

/** What the booking holds now: the agreed total and advance, the terms' balance days, the day. */
export type Agreement = {
  totalMinor: number;
  advanceMinor: number;
  balanceDueDays: number;
  /** An AD calendar day, `YYYY-MM-DD`. */
  functionOn: string;
};

/**
 * A booking's schedule drawn again after an agreed change (decision 728): a new total, or a new
 * function day. The same payers in the shares they had, the advance still due the day it was
 * first asked (or the function day, if the function moved before it), an instalment in between
 * kept on its day while it still falls before the new balance date and folded into the balance
 * otherwise, and the balance the terms' days before the function. Null for a booking with no
 * schedule, which stays without one. Payments aren't the schedule's: what was paid is put against
 * the new one as against the old, and paid beyond the new total reads as paid over.
 */
export function redrawnSchedule(
  existing: readonly ScheduledInstalment[],
  agreement: Agreement,
): Instalment[] | null {
  if (existing.length === 0) {
    return null;
  }

  const { totalMinor, advanceMinor, balanceDueDays, functionOn } = agreement;
  const oldTotal = existing.reduce((total, { amountMinor }) => total + amountMinor, 0);
  const firstAsked =
    existing.find(({ stage }) => stage === 'ADVANCE')?.dueOn ??
    existing.map(({ dueOn }) => dueOn).toSorted()[0] ??
    functionOn;
  const bookedOn = firstAsked > functionOn ? functionOn : firstAsked;
  const balanceDue = latest(bookedOn, addDays(functionOn, -balanceDueDays));
  const advanceBp = Math.ceil((advanceMinor * BASIS_POINTS) / Math.max(totalMinor, 1));
  let room = BASIS_POINTS - advanceBp;
  const between = [];

  for (const [dueOn, amount] of byDay(existing.filter(({ stage }) => stage === 'INSTALMENT'))) {
    const shareBp = Math.floor((amount * BASIS_POINTS) / Math.max(oldTotal, 1));

    if (dueOn >= bookedOn && dueOn <= balanceDue && shareBp > 0 && shareBp <= room) {
      between.push({ dueOn, shareBp });
      room -= shareBp;
    }
  }

  return instalmentSchedule({
    totalMinor,
    advanceBp: Math.min(advanceBp, BASIS_POINTS),
    advanceMinor,
    balanceDueDays,
    bookedOn,
    functionOn,
    between,
    payers: payersOf(existing, oldTotal),
  });
}

/** Each payer's share of the old schedule, in basis points, making the whole on the first. */
function payersOf(existing: readonly ScheduledInstalment[], oldTotal: number): Payer[] {
  const amounts = new Map<string, number>();

  for (const { payer, amountMinor } of existing) {
    amounts.set(payer, (amounts.get(payer) ?? 0) + amountMinor);
  }

  const payers = [...amounts]
    .map(([name, amount]) => ({
      name,
      shareBp: Math.round((amount * BASIS_POINTS) / Math.max(oldTotal, 1)),
    }))
    .filter(({ shareBp }) => shareBp > 0);
  const [first] = payers;

  if (first) {
    first.shareBp += BASIS_POINTS - payers.reduce((total, { shareBp }) => total + shareBp, 0);
  }

  return payers;
}

function byDay(instalments: readonly ScheduledInstalment[]): Map<string, number> {
  const days = new Map<string, number>();

  for (const { dueOn, amountMinor } of instalments) {
    days.set(dueOn, (days.get(dueOn) ?? 0) + amountMinor);
  }

  return new Map([...days].toSorted(([a], [b]) => a.localeCompare(b)));
}

const latest = (a: string, b: string) => (a > b ? a : b);

function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}
