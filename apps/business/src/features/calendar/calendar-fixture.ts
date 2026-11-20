import type { Calendar, CalendarSlot } from '@mela/contracts';

export const SHUBHA = '019a0000-0000-7000-8000-0000000000a1';
export const GRAND = '019a0000-0000-7000-8000-0000000000a2';
export const MORNING = '019a0000-0000-7000-8000-0000000000b1';
export const EVENING = '019a0000-0000-7000-8000-0000000000b2';
export const LAMA_BOOKING = '019a0000-0000-7000-8000-000000000001';

/** The day a saait falls on, and the Lamas hold Shubha Hall's evening: 10 Mangsir 2083. */
export const SAAIT_DAY = '2026-11-26';

const free = (hallId: string, shiftId: string): CalendarSlot => ({
  hallId,
  shiftId,
  state: 'FREE',
  bookingId: null,
  familyName: null,
  heldUntil: null,
  waiting: 0,
});

export const LAMA_HOLD: CalendarSlot = {
  ...free(SHUBHA, EVENING),
  state: 'HELD',
  bookingId: LAMA_BOOKING,
  familyName: 'Lama family',
  heldUntil: '2026-11-28T12:15:00.000Z',
  waiting: 1,
};

/** The AD day `days` after one, as `YYYY-MM-DD`. */
const dayAfter = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Mangsir 2083 at a venue of two halls and two shifts, seen on 5 Mangsir (21 November). */
export const MANGSIR: Calendar = {
  year: 2083,
  month: 8,
  today: '2026-11-21',
  halls: [
    { id: SHUBHA, name: 'Shubha Hall', partIds: [] },
    { id: GRAND, name: 'Grand Hall', partIds: [] },
  ],
  shifts: [
    { id: MORNING, name: 'Morning', startMinute: 600, endMinute: 900 },
    { id: EVENING, name: 'Evening', startMinute: 1020, endMinute: 1320 },
  ],
  days: Array.from({ length: 29 }, (_, index) => {
    const date = dayAfter('2026-11-17', index);
    const isSaait = date === SAAIT_DAY;

    return {
      date,
      day: index + 1,
      saait: isSaait ? ['MARRIAGE'] : [],
      slots: [
        free(SHUBHA, MORNING),
        isSaait ? LAMA_HOLD : free(SHUBHA, EVENING),
        free(GRAND, MORNING),
        free(GRAND, EVENING),
      ],
    };
  }),
  saaitKnown: true,
};
