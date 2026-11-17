import { describe, expect, it } from 'vitest';

import { physicalParts, slotStates, type Occupant } from './slots.js';

const HALL_A = { id: 'a', partIds: [] };
const HALL_B = { id: 'b', partIds: [] };
const GRAND = { id: 'ab', partIds: ['a', 'b'] };
const HALLS = [HALL_A, HALL_B, GRAND];

const MORNING = { id: 'morning', startMinute: 9 * 60, endMinute: 14 * 60 };
const EVENING = { id: 'evening', startMinute: 17 * 60, endMinute: 25 * 60 };
const WHOLE_DAY = { id: 'day', startMinute: 9 * 60, endMinute: 23 * 60 };
const SHIFTS = [MORNING, EVENING, WHOLE_DAY];

const NOW = new Date('2026-11-17T06:00:00Z');
const DAY = '2026-11-25';
const NEXT = '2026-11-26';

const occupant = (overrides: Partial<Occupant>): Occupant => ({
  bookingId: 'booking',
  status: 'CONFIRMED',
  familyName: 'Shrestha',
  hallId: 'a',
  shiftId: 'evening',
  date: DAY,
  heldUntil: null,
  ...overrides,
});

const stateOf = (occupants: Occupant[], date: string, hallId: string, shiftId: string) =>
  slotStates([DAY, NEXT], HALLS, SHIFTS, occupants, NOW)
    .get(date)
    ?.find((slot) => slot.hallId === hallId && slot.shiftId === shiftId);

describe('slotStates', () => {
  it('shows every hall and shift free on an empty day', () => {
    const day = slotStates([DAY], HALLS, SHIFTS, [], NOW).get(DAY) ?? [];

    expect(day).toHaveLength(9);
    expect(day.every(({ state }) => state === 'FREE')).toBe(true);
  });

  it('shows a booking in its own slot, and blocks the combined hall that stands on it', () => {
    const occupants = [occupant({})];

    expect(stateOf(occupants, DAY, 'a', 'evening')).toMatchObject({
      state: 'CONFIRMED',
      familyName: 'Shrestha',
    });
    expect(stateOf(occupants, DAY, 'ab', 'evening')).toMatchObject({ state: 'BLOCKED' });
    expect(stateOf(occupants, DAY, 'b', 'evening')?.state).toBe('FREE');
  });

  it('blocks both parts when the combined hall is booked', () => {
    const occupants = [
      occupant({ hallId: 'ab', status: 'HELD', heldUntil: new Date('2026-11-20') }),
    ];

    expect(stateOf(occupants, DAY, 'a', 'evening')?.state).toBe('BLOCKED');
    expect(stateOf(occupants, DAY, 'b', 'evening')?.state).toBe('BLOCKED');
    expect(stateOf(occupants, DAY, 'ab', 'evening')).toMatchObject({
      state: 'HELD',
      heldUntil: new Date('2026-11-20'),
    });
  });

  it('blocks shifts that overlap in time, and the next morning only when an evening runs into it', () => {
    const occupants = [occupant({ shiftId: 'day' })];

    expect(stateOf(occupants, DAY, 'a', 'morning')?.state).toBe('BLOCKED');
    expect(stateOf(occupants, DAY, 'a', 'evening')?.state).toBe('BLOCKED');
    expect(stateOf(occupants, NEXT, 'a', 'morning')?.state).toBe('FREE');

    // The evening runs to 01:00, so a shift from midnight the next day is taken; one from 01:00 isn't.
    const dawn = { id: 'dawn', startMinute: 0, endMinute: 120 };
    const after = { id: 'after', startMinute: 60, endMinute: 180 };
    const next = slotStates([NEXT], [HALL_A], [EVENING, dawn, after], [occupant({})], NOW).get(
      NEXT,
    );

    expect(next?.find((slot) => slot.shiftId === 'dawn')?.state).toBe('BLOCKED');
    expect(next?.find((slot) => slot.shiftId === 'after')?.state).toBe('FREE');
  });

  it('treats a hold past its time as free, before the sweeper has released it', () => {
    const lapsed = [occupant({ status: 'HELD', heldUntil: new Date('2026-11-17T05:59:00Z') })];

    expect(stateOf(lapsed, DAY, 'a', 'evening')?.state).toBe('FREE');
  });
});

describe('physicalParts', () => {
  it('is the hall itself when single, and its parts when combined', () => {
    expect(physicalParts(HALL_A)).toEqual(['a']);
    expect(physicalParts(GRAND)).toEqual(['a', 'b']);
  });
});
