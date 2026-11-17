import type { InstalmentStage } from '@mela/contracts';

import { DomainError } from '#core/errors/domain-error.js';

/**
 * A booking's payment schedule (decision 722), from its all-in total and the venue's terms: the
 * advance on the day it is booked, any instalments agreed in between, and the balance the terms'
 * days before the function. Each is shared between the family's payers, such as a bride's father
 * and her uncle. Pure, so the quote, the booking and the reminders all read the same schedule.
 *
 * Every amount is paisa. The advance and any instalment in between are whole rupees, rounded to
 * the nearest, because a family pays round figures; the balance is what is left, so the schedule
 * always adds up to the total exactly. A payer's part is shared out by the largest remainder,
 * again in whole rupees, with any odd paisa on the first payer. Nothing of Rs 0 is listed.
 */

const BASIS_POINTS = 10_000;
const PAISA_PER_RUPEE = 100;
const DAY_MS = 86_400_000;

export class InstalmentScheduleError extends DomainError {
  readonly code = 'SCHEDULE_INVALID';
  readonly status = 422;
  readonly title = 'This payment schedule doesn’t add up';
}

/** One of the family's payers and the share of every instalment they pay, in basis points. */
export type Payer = { name: string; shareBp: number };

export type ScheduleRequest = {
  totalMinor: number;
  /** The terms' advance, as a share of the total. */
  advanceBp: number;
  /**
   * The advance itself, when an accepted quote has fixed it (P1e's `advanceDue`, rounded up), so
   * the schedule asks exactly what confirms the booking. Otherwise the share, in whole rupees.
   */
  advanceMinor?: number;
  /** The balance is due this many days before the function. */
  balanceDueDays: number;
  /** AD calendar days, `YYYY-MM-DD`, as Nepal's clock reads them. */
  bookedOn: string;
  functionOn: string;
  /** Instalments the family agrees between the advance and the balance, each a share of the total. */
  between: { dueOn: string; shareBp: number }[];
  /** Their shares make 10,000 basis points. */
  payers: Payer[];
};

export type Instalment = {
  stage: InstalmentStage;
  /** Which payment of the schedule, from 1; a stage's payers share its number. */
  sequence: number;
  dueOn: string;
  payer: string;
  amountMinor: number;
};

type Stage = { stage: InstalmentStage; dueOn: string; amountMinor: number };

export function instalmentSchedule(request: ScheduleRequest): Instalment[] {
  check(request);

  const stages = stagesOf(request).filter(({ amountMinor }) => amountMinor > 0);

  return stages.flatMap(({ stage, dueOn, amountMinor }, index) =>
    shareOut(amountMinor, request.payers)
      .map((part, payer) => ({
        stage,
        sequence: index + 1,
        dueOn,
        payer: request.payers[payer]?.name ?? '',
        amountMinor: part,
      }))
      .filter((instalment) => instalment.amountMinor > 0),
  );
}

function stagesOf({
  totalMinor,
  advanceBp,
  advanceMinor,
  balanceDueDays,
  bookedOn,
  functionOn,
  between,
}: ScheduleRequest): Stage[] {
  const balanceDue = latest(bookedOn, addDays(functionOn, -balanceDueDays));
  const asked = [
    { stage: 'ADVANCE' as const, dueOn: bookedOn, shareBp: advanceBp },
    ...between
      .toSorted((a, b) => a.dueOn.localeCompare(b.dueOn))
      .map(({ dueOn, shareBp }) => ({ stage: 'INSTALMENT' as const, dueOn, shareBp })),
  ];
  const stages: Stage[] = [];
  let left = totalMinor;

  for (const { stage, dueOn, shareBp } of asked) {
    const share =
      stage === 'ADVANCE' && advanceMinor !== undefined
        ? advanceMinor
        : wholeRupeesOf(totalMinor, shareBp);
    // Never more than is left, which rounding up to a rupee could otherwise ask for.
    const amountMinor = Math.min(left, share);

    stages.push({ stage, dueOn, amountMinor });
    left -= amountMinor;
  }

  stages.push({ stage: 'BALANCE', dueOn: balanceDue, amountMinor: left });

  return stages;
}

/** A share of the total, to the nearest whole rupee; the whole total when the share is all of it. */
function wholeRupeesOf(totalMinor: number, shareBp: number): number {
  if (shareBp === BASIS_POINTS) {
    return totalMinor;
  }

  const unit = BASIS_POINTS * PAISA_PER_RUPEE;

  return Math.floor((totalMinor * shareBp + unit / 2) / unit) * PAISA_PER_RUPEE;
}

/** An amount shared by the payers' basis points, in whole rupees, by the largest remainder. */
function shareOut(amountMinor: number, payers: Payer[]): number[] {
  const rupees = Math.floor(amountMinor / PAISA_PER_RUPEE);
  const paisa = amountMinor % PAISA_PER_RUPEE;
  const parts = payers.map(({ shareBp }) => ({
    rupees: Math.floor((rupees * shareBp) / BASIS_POINTS),
    remainder: (rupees * shareBp) % BASIS_POINTS,
  }));
  let short = rupees - parts.reduce((total, part) => total + part.rupees, 0);

  for (const index of parts
    .map((part, at) => ({ at, remainder: part.remainder }))
    .toSorted((a, b) => (a.remainder === b.remainder ? a.at - b.at : b.remainder - a.remainder))
    .map(({ at }) => at)) {
    if (short === 0) {
      break;
    }

    const part = parts[index];

    if (part) {
      part.rupees += 1;
      short -= 1;
    }
  }

  return parts.map((part, at) => part.rupees * PAISA_PER_RUPEE + (at === 0 ? paisa : 0));
}

function check({
  totalMinor,
  advanceBp,
  advanceMinor,
  balanceDueDays,
  bookedOn,
  functionOn,
  between,
  payers,
}: ScheduleRequest): void {
  const shares = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const balanceDue = latest(bookedOn, addDays(functionOn, -balanceDueDays));
  const problems = [
    !Number.isSafeInteger(totalMinor) || totalMinor < 0,
    advanceMinor !== undefined &&
      (!Number.isSafeInteger(advanceMinor) || advanceMinor < 0 || advanceMinor > totalMinor),
    !isShare(advanceBp) || !Number.isInteger(balanceDueDays) || balanceDueDays < 0,
    functionOn < bookedOn,
    payers.length === 0 || payers.some(({ shareBp }) => !isShare(shareBp) || shareBp === 0),
    shares(payers.map(({ shareBp }) => shareBp)) !== BASIS_POINTS,
    between.some(
      ({ dueOn, shareBp }) =>
        !isShare(shareBp) || shareBp === 0 || dueOn < bookedOn || dueOn > balanceDue,
    ),
    advanceBp + shares(between.map(({ shareBp }) => shareBp)) > BASIS_POINTS,
  ];

  if (problems.some(Boolean)) {
    throw new InstalmentScheduleError();
  }
}

const isShare = (bp: number) => Number.isInteger(bp) && bp >= 0 && bp <= BASIS_POINTS;

const latest = (a: string, b: string) => (a > b ? a : b);

/** An AD calendar day moved by whole days, with no clock or zone involved. */
function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}
