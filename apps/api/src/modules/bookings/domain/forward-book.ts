import type { SaaitTally, SlotState } from '@mela/contracts';

import { slotStates, type HallShape, type Occupant, type ShiftTimes } from './slots.js';

/**
 * The forward book's sums (doc 22, P1h; decision 679), pure so they are tested without a database.
 * A saait month is counted slot by slot, a hall and a shift on a saait day, exactly as the calendar
 * shows it, so "Mangsir has N saait slots and you've sold M" agrees with what a manager sees.
 */

export type SaaitSlotTally = SaaitTally & { hallId: string; shiftId: string };

export type SaaitTallyInput = {
  /** The month's saait days, `YYYY-MM-DD`. */
  days: readonly string[];
  halls: readonly HallShape[];
  shifts: readonly ShiftTimes[];
  occupants: readonly Occupant[];
  now: Date;
  /** Today in Nepal, `YYYY-MM-DD`: a free slot before it can no longer be sold. */
  today: string;
};

const NOTHING: SaaitTally = { sold: 0, held: 0, taken: 0, free: 0, passed: 0 };

function bucketOf(state: SlotState, date: string, today: string): keyof SaaitTally {
  switch (state) {
    case 'CONFIRMED':
    case 'COMPLETED': {
      return 'sold';
    }
    case 'HELD': {
      return 'held';
    }
    case 'BLOCKED': {
      return 'taken';
    }
    case 'FREE': {
      return date < today ? 'passed' : 'free';
    }
  }
}

/** Each hall and shift's tally over the month's saait days, and the month's in all. */
export function saaitTally({ days, halls, shifts, occupants, now, today }: SaaitTallyInput): {
  total: SaaitTally;
  slots: SaaitSlotTally[];
} {
  const slots = new Map<string, SaaitSlotTally>(
    halls.flatMap((hall) =>
      shifts.map((shift) => [
        `${hall.id}|${shift.id}`,
        { hallId: hall.id, shiftId: shift.id, ...NOTHING },
      ]),
    ),
  );
  const total = { ...NOTHING };

  for (const [date, answers] of slotStates(days, halls, shifts, occupants, now)) {
    for (const { hallId, shiftId, state } of answers) {
      const bucket = bucketOf(state, date, today);
      const slot = slots.get(`${hallId}|${shiftId}`);

      total[bucket] += 1;

      if (slot) {
        slot[bucket] += 1;
      }
    }
  }

  return { total, slots: [...slots.values()] };
}

/** A Bikram Sambat month: 1 is Baisakh and 12 is Chaitra. */
export type BsMonth = { year: number; month: number };

/** The Bikram Sambat month after this one: Baisakh follows Chaitra, in the next year. */
export function monthAfter({ year, month }: BsMonth): BsMonth {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}
