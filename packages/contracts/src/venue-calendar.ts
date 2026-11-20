import type { Calendar, CalendarDay, CalendarSlot, SlotState } from './bookings.js';

/*
 * A venue's month as its views draw it (decision 820): weeks, how full a day is, whose a slot is,
 * the day a phone opens on. Pure, so the dashboard's calendar and Mela Business's draw the same
 * month from the same read (decision 996).
 */

/** The day of the week of an AD day, 0 for Sunday, which starts Nepal's week. */
export function weekdayOf(date: string): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);

  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** The month's days in weeks, Sunday first, with null where a week runs outside the month. */
export function weeksOf(days: readonly CalendarDay[]): (CalendarDay | null)[][] {
  const first = days[0];

  if (!first) {
    return [];
  }

  const cells: (CalendarDay | null)[] = [
    ...Array.from({ length: weekdayOf(first.date) }, () => null),
    ...days,
  ];

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

/** States in which a slot can't be held: booked, held, done, or taken by a hall it shares. */
const STANDING = new Set<SlotState>(['HELD', 'CONFIRMED', 'COMPLETED', 'BLOCKED']);

/** How full a day is: slots that can't be held, of every slot it has. */
export function fullnessOf(day: CalendarDay): { taken: number; total: number } {
  return {
    taken: day.slots.filter(({ state }) => STANDING.has(state)).length,
    total: day.slots.length,
  };
}

/** Whether a family has a hall that day, held or booked, which the phone's week strip dots. */
export const hasFunction = (day: CalendarDay) =>
  day.slots.some(({ state }) => state === 'HELD' || state === 'CONFIRMED' || state === 'COMPLETED');

/** One hall's slot for one shift, which the calendar's read always has unless a hall is new. */
export function slotOf(
  day: CalendarDay,
  hallId: string,
  shiftId: string,
): CalendarSlot | undefined {
  return day.slots.find((slot) => slot.hallId === hallId && slot.shiftId === shiftId);
}

/** "Basnet" of "Basnet family", which is how a cell for one hall names who has it. */
export function surnameOf(familyName: string): string {
  const [first] = familyName.trim().split(/\s+/u);

  return first ?? familyName;
}

/** The halls a view shows: every one, or the one chosen if it is still the venue's. */
export function hallsShown(calendar: Calendar, hall: string | null): Calendar['halls'] {
  const chosen = calendar.halls.filter(({ id }) => id === hall);

  return chosen.length > 0 ? chosen : calendar.halls;
}

/**
 * The day a phone opens on: the one in the address, else today when it falls in the month, else
 * the month's first saait day still to come, else its first day.
 */
export function openingDay(calendar: Calendar, asked: string | null): string {
  const has = (date: string | null) =>
    date !== null && calendar.days.some((day) => day.date === date);

  if (has(asked)) {
    return asked ?? '';
  }

  if (has(calendar.today)) {
    return calendar.today;
  }

  const saait = calendar.days.find(
    ({ date, saait: kinds }) => kinds.length > 0 && date >= calendar.today,
  );

  return saait?.date ?? calendar.days[0]?.date ?? calendar.today;
}

/**
 * The day under a strip of saait days only (decision 910): the chosen day if it is one, else the
 * next saait day from today, else the month's first, so "is the next saait date free?" is answered
 * the moment the switch is on, not after a tap. A month with no saait day keeps the day it had.
 */
export function saaitDayFor(calendar: Calendar, selected: string): string {
  const saait = calendar.days.filter(({ saait: kinds }) => kinds.length > 0);

  if (saait.length === 0 || saait.some(({ date }) => date === selected)) {
    return selected;
  }

  return (saait.find(({ date }) => date >= calendar.today) ?? saait[0])?.date ?? selected;
}

/**
 * Each hall's shortest distinct word, for a month cell too narrow for its whole name: "Shubha",
 * "Mangal" and "Grand" of three "… Hall"s, "A" and "B" of "Hall A" and "Hall B". Where no one
 * word tells them apart, each keeps its whole name.
 */
export function shortHallNames(
  halls: readonly { id: string; name: string }[],
): Map<string, string> {
  const words = halls.map(({ name }) => name.trim().split(/\s+/u));
  const longest = Math.max(0, ...words.map((each) => each.length));
  const index = Array.from({ length: longest }, (_, at) => at).find((at) => {
    const picked = words.map((each) => each[at]);

    return picked.every(Boolean) && new Set(picked).size === halls.length;
  });

  return new Map(
    halls.map(({ id, name }, at) => [
      id,
      index === undefined ? name : (words[at]?.[index] ?? name),
    ]),
  );
}

/** Halls past which a month cell counts free halls per shift instead of drawing a row for each. */
export const MAX_HALL_ROWS = 4;

/** How many of the shown halls are free for a shift on a day. */
export function freeHalls(day: CalendarDay, hallIds: readonly string[], shiftId: string): number {
  return hallIds.filter((hallId) => slotOf(day, hallId, shiftId)?.state === 'FREE').length;
}
