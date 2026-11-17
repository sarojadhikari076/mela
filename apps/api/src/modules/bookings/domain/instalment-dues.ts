import type { InstalmentStage } from './instalment-schedule.js';

/**
 * What a booking still owes (decision 724), from its schedule and the money a cashier has seen
 * arrive: only confirmed payments count, never one recorded on a screenshot. A payment goes to its
 * own payer's instalments first, in schedule order, and anything over to the family's others, so
 * the venue sees who still owes what. The advance is covered once what was paid reaches it,
 * whoever paid, which is what confirms a booking. Pure; the caller passes Nepal's day.
 */
export type ScheduledInstalment = {
  id: string;
  stage: InstalmentStage;
  sequence: number;
  /** An AD calendar day, `YYYY-MM-DD`. */
  dueOn: string;
  payer: string;
  amountMinor: number;
};

/** A confirmed payment, and who paid it if the cashier knew, to put against the schedule. */
export type PaidAmount = { amountMinor: number; payer: string | null };

export type InstalmentDue = ScheduledInstalment & {
  paidMinor: number;
  dueMinor: number;
  /** Past its day with something still owed. */
  overdue: boolean;
};

export type BookingDues = {
  instalments: InstalmentDue[];
  totalMinor: number;
  paidMinor: number;
  dueMinor: number;
  overdueMinor: number;
  /** Paid beyond the whole price, which the venue owes back or keeps against a change. */
  overpaidMinor: number;
  advanceCovered: boolean;
  /** The earliest day something is still owed, and how much falls due on it. */
  next: { dueOn: string; dueMinor: number } | null;
};

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function instalmentDues(
  schedule: ScheduledInstalment[],
  payments: PaidAmount[],
  today: string,
): BookingDues {
  const ordered = schedule.toSorted((a, b) =>
    a.sequence === b.sequence ? a.dueOn.localeCompare(b.dueOn) : a.sequence - b.sequence,
  );
  const owed = new Map(ordered.map(({ id, amountMinor }) => [id, amountMinor]));
  let over = 0;

  for (const { amountMinor, payer } of payments) {
    const theirs = ordered.filter((instalment) => instalment.payer === payer);
    const others = ordered.filter((instalment) => instalment.payer !== payer);
    let left = amountMinor;

    for (const { id } of [...theirs, ...others]) {
      const due = owed.get(id) ?? 0;
      const put = Math.min(due, left);

      owed.set(id, due - put);
      left -= put;
    }

    over += left;
  }

  const instalments = ordered.map((instalment) => {
    const dueMinor = owed.get(instalment.id) ?? 0;

    return {
      ...instalment,
      paidMinor: instalment.amountMinor - dueMinor,
      dueMinor,
      overdue: dueMinor > 0 && instalment.dueOn < today,
    };
  });
  const paidMinor = sum(payments.map(({ amountMinor }) => amountMinor));
  const advance = sum(
    ordered.filter(({ stage }) => stage === 'ADVANCE').map(({ amountMinor }) => amountMinor),
  );
  const owing = instalments.filter(({ dueMinor }) => dueMinor > 0);
  const nextDay = owing[0]?.dueOn ?? null;

  return {
    instalments,
    totalMinor: sum(ordered.map(({ amountMinor }) => amountMinor)),
    paidMinor,
    dueMinor: sum(owing.map(({ dueMinor }) => dueMinor)),
    overdueMinor: sum(owing.filter(({ overdue }) => overdue).map(({ dueMinor }) => dueMinor)),
    overpaidMinor: over,
    advanceCovered: paidMinor >= advance,
    next:
      nextDay === null
        ? null
        : {
            dueOn: nextDay,
            dueMinor: sum(
              owing.filter(({ dueOn }) => dueOn === nextDay).map(({ dueMinor }) => dueMinor),
            ),
          },
  };
}

/** What is still owed on instalments due on or before that day, such as the week's end. */
export function dueBy(dues: BookingDues, day: string): number {
  return sum(dues.instalments.filter(({ dueOn }) => dueOn <= day).map(({ dueMinor }) => dueMinor));
}
