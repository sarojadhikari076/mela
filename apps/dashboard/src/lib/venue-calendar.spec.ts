import type { Calendar, CalendarDay, CalendarSlot } from '@mela/contracts';
import { bikramSambatMonthDays } from '@mela/i18n';
import { describe, expect, it } from 'vitest';

import { adMonthSpan } from './booking-format';
import {
  calendarHref,
  fullnessOf,
  hasFunction,
  openingDay,
  readCalendarState,
  saaitDayFor,
  shortHallNames,
  surnameOf,
  weekdayOf,
  weeksOf,
} from './venue-calendar';

const HALL = '00000000-0000-4000-8000-000000000001';
const SHIFT = '00000000-0000-4000-8000-000000000002';

const slot = (state: CalendarSlot['state']): CalendarSlot => ({
  hallId: HALL,
  shiftId: SHIFT,
  state,
  bookingId: null,
  familyName: null,
  heldUntil: null,
  waiting: 0,
});

/** Mangsir 2083 begins on Tuesday 17 November 2026. */
const mangsir: CalendarDay[] = bikramSambatMonthDays(2083, 8).map((date, index) => ({
  date,
  day: index + 1,
  saait: index === 9 ? ['MARRIAGE'] : [],
  slots: [slot('FREE')],
}));

const calendar = (today: string): Calendar => ({
  year: 2083,
  month: 8,
  today,
  halls: [{ id: HALL, name: 'Shubha Hall', partIds: [] }],
  shifts: [{ id: SHIFT, name: 'Evening', startMinute: 1020, endMinute: 1320 }],
  days: mangsir,
  saaitKnown: true,
});

describe('the venue calendar’s address (decision 820)', () => {
  it('opens the month a day names when the address gives only the day', () => {
    expect(readCalendarState({ day: '2026-11-26' }, '2026-10-01')).toMatchObject({
      year: 2083,
      month: 8,
      day: '2026-11-26',
    });
  });

  it('drops a day outside the month asked for, and reads the rest', () => {
    expect(
      readCalendarState(
        { year: '2083', month: '9', day: '2026-11-26', view: 'halls', saait: '1' },
        '2026-11-19',
      ),
    ).toEqual({ year: 2083, month: 9, day: null, hall: null, view: 'halls', saaitOnly: true });
  });

  it('falls back to this month in Nepal for a month it can’t read', () => {
    expect(readCalendarState({ year: '1990', month: '13' }, '2026-11-19')).toMatchObject({
      year: 2083,
      month: 8,
      view: 'month',
    });
  });

  it('writes only what isn’t the default', () => {
    expect(calendarHref({})).toBe('/venue/calendar');
    expect(calendarHref({ year: 2083, month: 8, view: 'month', saaitOnly: false })).toBe(
      '/venue/calendar?year=2083&month=8',
    );
    expect(calendarHref({ year: 2083, month: 8, hall: HALL, saaitOnly: true })).toBe(
      `/venue/calendar?year=2083&month=8&hall=${HALL}&saait=1`,
    );
  });
});

describe('a month in weeks, Sunday first', () => {
  it('starts Mangsir 2083 on its Tuesday, and pads both ends to whole weeks', () => {
    const weeks = weeksOf(mangsir);

    expect(weekdayOf('2026-11-17')).toBe(2);
    expect(weeks[0]?.slice(0, 3).map((day) => day?.day ?? null)).toEqual([null, null, 1]);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(mangsir.length);
  });
});

describe('a day’s fullness', () => {
  it('counts held, booked, done and taken slots, and dots only a family’s', () => {
    const day: CalendarDay = {
      ...(mangsir[0] as CalendarDay),
      slots: [slot('FREE'), slot('BLOCKED'), slot('HELD'), slot('CONFIRMED')],
    };

    expect(fullnessOf(day)).toEqual({ taken: 3, total: 4 });
    expect(hasFunction(day)).toBe(true);
    expect(hasFunction({ ...day, slots: [slot('BLOCKED')] })).toBe(false);
  });

  it('names a family by its first word', () => {
    expect(surnameOf('Basnet family')).toBe('Basnet');
    expect(surnameOf('  KC  ')).toBe('KC');
  });
});

describe('the day a phone opens on', () => {
  it('is the address’s day, then today, then the next saait day, then the first', () => {
    expect(openingDay(calendar('2026-11-19'), '2026-11-30')).toBe('2026-11-30');
    expect(openingDay(calendar('2026-11-19'), null)).toBe('2026-11-19');
    expect(openingDay(calendar('2026-10-01'), null)).toBe(mangsir[9]?.date);
    expect(openingDay(calendar('2027-01-01'), null)).toBe(mangsir[0]?.date);
  });
});

describe('the day a saait-only strip shows', () => {
  /** Saait on the 3rd, 10th and 21st of Mangsir: 19 and 26 November and 7 December. */
  const saaitOn = (today: string): Calendar => ({
    ...calendar(today),
    days: mangsir.map((day, index) => ({
      ...day,
      saait: [2, 9, 20].includes(index) ? ['MARRIAGE'] : [],
    })),
  });
  const date = (index: number) => mangsir[index]?.date ?? '';

  it('keeps a saait day already chosen', () => {
    expect(saaitDayFor(saaitOn('2026-11-20'), date(20))).toBe(date(20));
    expect(saaitDayFor(saaitOn('2026-11-20'), date(2))).toBe(date(2));
  });

  it('moves any other day to the next saait day from today, as the pitch asks', () => {
    expect(saaitDayFor(saaitOn('2026-11-20'), '2026-11-20')).toBe(date(9));
    expect(saaitDayFor(saaitOn('2026-11-27'), date(0))).toBe(date(20));
  });

  it('takes the month’s first saait day once they have all passed', () => {
    expect(saaitDayFor(saaitOn('2026-12-14'), '2026-12-14')).toBe(date(2));
  });

  it('leaves the day where it is in a month with no saait day', () => {
    const plain: Calendar = {
      ...calendar('2026-11-20'),
      days: mangsir.map((day) => ({ ...day, saait: [] })),
    };

    expect(saaitDayFor(plain, '2026-11-20')).toBe('2026-11-20');
  });
});

describe('the AD months a BS month spans', () => {
  it('names one or both months, and both years across a new year', () => {
    expect(adMonthSpan('2026-11-17', '2026-12-15', 'en')).toBe('Nov–Dec 2026');
    expect(adMonthSpan('2026-12-16', '2027-01-14', 'en')).toBe('Dec 2026–Jan 2027');
    expect(adMonthSpan('2026-11-02', '2026-11-29', 'en')).toBe('Nov 2026');
    expect(adMonthSpan('2026-11-17', '2026-12-15', 'ne')).toBe('नोभेम्बर–डिसेम्बर २०२६');
  });
});

describe('a hall’s name in a narrow month cell', () => {
  const names = (halls: string[]) => [
    ...shortHallNames(halls.map((name, index) => ({ id: String(index), name }))).values(),
  ];

  it('is the word that tells the halls apart', () => {
    expect(names(['Shubha Hall', 'Mangal Hall', 'Grand Hall'])).toEqual([
      'Shubha',
      'Mangal',
      'Grand',
    ]);
    expect(names(['Hall A', 'Hall B'])).toEqual(['A', 'B']);
  });

  it('is the whole name when no one word does', () => {
    expect(names(['Garden', 'Garden Hall'])).toEqual(['Garden', 'Garden Hall']);
  });
});
