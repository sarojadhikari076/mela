import { afterEach, describe, expect, it } from 'vitest';

import {
  bikramSambatMonth,
  bikramSambatFor,
  nepaliFiscalYear,
  formatDayMonthIn,
  formatEventDay,
  formatEventStart,
  formatEventWhen,
  withBikramSambat,
} from './bikram-sambat.js';
import { formatNepaliDay, formatNepaliTime } from './nepali-dates.js';

const NEPAL = { timeZone: 'Asia/Kathmandu' };

/**
 * Decision 439. Every expected date here is one Nepal published: New Year 2082 and 2083 from the
 * national celebrations, and Dashain's and Tihar's days from Hamro Patro's holiday list. They pin
 * the calendar library's table, so a release that moves a month fails here, not on a ticket.
 */
describe('bikramSambatMonth', () => {
  it('names a month by its number, Baisakh first, as calendars spell it', () => {
    expect(bikramSambatMonth(1)).toBe('Baisakh');
    expect(bikramSambatMonth(8)).toBe('Mangsir');
    expect(bikramSambatMonth(10, 'ne')).toBe('माघ');
    expect(bikramSambatMonth(12, 'ne')).toBe('चैत');
  });
});

describe('bikramSambatFor', () => {
  it('gives the day Nepal published for New Year, Dashain and Tihar', () => {
    expect(bikramSambatFor('2025-04-14T06:00:00Z', NEPAL)).toBe('1 Baisakh 2082 BS');
    expect(bikramSambatFor('2025-10-02T06:00:00Z', NEPAL)).toBe('16 Asoj 2082 BS');
    expect(bikramSambatFor('2025-10-20T06:00:00Z', NEPAL)).toBe('3 Kartik 2082 BS');
    expect(bikramSambatFor('2026-04-14T06:00:00Z', NEPAL)).toBe('1 Baisakh 2083 BS');
  });

  it('writes it in Nepali, with Nepali digits, as a Nepali calendar does', () => {
    expect(bikramSambatFor('2026-04-14T06:00:00Z', { ...NEPAL, language: 'ne' })).toBe(
      '१ बैशाख २०८३',
    );
    expect(bikramSambatFor('2025-10-02T06:00:00Z', { ...NEPAL, language: 'ne' })).toBe(
      '१६ असोज २०८२',
    );
  });

  it('takes the day in Nepal, not in UTC: midnight there is already the next day', () => {
    // 18:15 UTC on 13 April is 00:00 on the 14th in Kathmandu, which is 5 hours 45 ahead.
    expect(bikramSambatFor('2026-04-13T18:15:00Z', NEPAL)).toBe('1 Baisakh 2083 BS');
    expect(bikramSambatFor('2026-04-13T18:14:00Z', NEPAL)).not.toBe('1 Baisakh 2083 BS');
  });

  it('is used only for a time in Nepal, where people date things by it', () => {
    expect(bikramSambatFor('2026-04-14T06:00:00Z', { timeZone: 'Europe/London' })).toBeNull();
    expect(bikramSambatFor('2026-04-14T06:00:00Z', { timeZone: 'Australia/Sydney' })).toBeNull();
  });

  it('says nothing for a day beyond the calendar it knows, rather than guess', () => {
    expect(bikramSambatFor('2045-01-01T06:00:00Z', NEPAL)).toBeNull();
  });
});

/**
 * The machine's own timezone must not matter: the server runs in UTC and a buyer's browser
 * anywhere, and both render the same page.
 */
describe('wherever it runs', () => {
  const machine = process.env.TZ;

  afterEach(() => {
    process.env.TZ = machine;
  });

  it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Kathmandu', 'UTC'])(
    'gives the same day on a machine in %s',
    (zone) => {
      process.env.TZ = zone;

      expect(bikramSambatFor('2026-04-13T18:15:00Z', NEPAL)).toBe('1 Baisakh 2083 BS');
    },
  );
});

describe('formatEventStart', () => {
  it("adds Nepal's date to an event in Nepal, after the AD one", () => {
    expect(formatEventStart('2026-04-14T12:15:00Z', NEPAL)).toBe(
      'Tue, 14 Apr 2026, 18:00 · 1 Baisakh 2083 BS',
    );
  });

  it('writes both dates in Nepali on a Nepali page', () => {
    expect(formatEventStart('2026-04-14T12:15:00Z', { ...NEPAL, language: 'ne' })).toBe(
      '२०२६ अप्रिल १४, मङ्गल, १८:०० · १ बैशाख २०८३',
    );
  });

  it('leaves an event anywhere else as it was', () => {
    expect(formatEventStart('2027-07-02T17:00:00Z', { timeZone: 'Europe/London' })).toBe(
      'Fri, 2 Jul 2027, 18:00',
    );
  });
});

describe('withBikramSambat', () => {
  it("adds Nepal's date to whatever already says the day, only in Nepal", () => {
    expect(withBikramSambat('Tue, 14 Apr 2026', '2026-04-14T06:00:00Z', NEPAL)).toBe(
      'Tue, 14 Apr 2026 · 1 Baisakh 2083 BS',
    );
    expect(
      withBikramSambat('Tue, 14 Apr 2026', '2026-04-14T06:00:00Z', { timeZone: 'Europe/London' }),
    ).toBe('Tue, 14 Apr 2026');
  });
});

describe('formatEventDay and formatEventWhen', () => {
  it('say the day, and when with its zone, in either language', () => {
    expect(formatEventDay('2026-04-14T12:15:00Z', NEPAL)).toBe(
      'Tue, 14 Apr 2026 · 1 Baisakh 2083 BS',
    );
    expect(formatEventDay('2026-04-14T12:15:00Z', { ...NEPAL, language: 'ne' })).toBe(
      '२०२६ अप्रिल १४, मङ्गल · १ बैशाख २०८३',
    );
    expect(formatEventWhen('2026-04-14T12:15:00Z', NEPAL)).toBe(
      '14 Apr 2026, 18:00 GMT+5:45 · 1 Baisakh 2083 BS',
    );
    expect(formatEventWhen('2026-04-14T12:15:00Z', { ...NEPAL, language: 'ne' })).toBe(
      '२०२६ अप्रिल १४, मङ्गल, १८:०० GMT+5:45 · १ बैशाख २०८३',
    );
  });
});

/**
 * Our Nepali is written by hand so that a browser without Nepali data says the same thing. Node
 * has the full data, so it checks the hand against `Intl` every week for two years.
 */
describe('formatDayMonthIn', () => {
  it('gives a chart its day and month, in Nepali by our own words, by the zone asked', () => {
    // 00:30 on the 4th in Kathmandu is still the 3rd in London.
    expect(formatDayMonthIn('2027-07-03T18:45:00Z', { timeZone: 'Europe/London' })).toBe('3 Jul');
    expect(formatDayMonthIn('2027-07-03T18:45:00Z', { ...NEPAL, language: 'ne' })).toBe('जुलाई ४');
  });
});

describe('Nepali dates, against Intl', () => {
  const weeks = Array.from(
    { length: 104 },
    (_, week) => new Date(Date.UTC(2026, 0, 1 + week * 7, 13, 5)),
  );

  it.each(weeks.map((date) => [date.toISOString(), date] as const))('%s', (_, date) => {
    const zone = 'Asia/Kathmandu';
    const day = new Intl.DateTimeFormat('ne-NP', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: zone,
    }).format(date);
    const time = new Intl.DateTimeFormat('ne-NP', { timeStyle: 'short', timeZone: zone }).format(
      date,
    );

    expect(formatNepaliDay(date, zone)).toBe(day);
    expect(formatNepaliTime(date, zone)).toBe(time);
  });
});

describe('nepaliFiscalYear', () => {
  it('begins on 1 Shrawan, which is 17 July 2026, on the day it is in Nepal', () => {
    // 5:45pm on 16 July in Kathmandu: still the last day of Asar.
    expect(nepaliFiscalYear('2026-07-16T12:00:00Z')).toBe('2082/83');
    // A quarter past midnight on 17 July in Kathmandu, though still the 16th in London.
    expect(nepaliFiscalYear('2026-07-16T18:30:00Z')).toBe('2083/84');
  });

  it('runs to the end of Asar, across the AD new year', () => {
    expect(nepaliFiscalYear('2026-11-12T06:00:00Z')).toBe('2083/84');
    expect(nepaliFiscalYear('2027-03-20T06:00:00Z')).toBe('2083/84');
  });

  it('refuses a day beyond the calendar it knows, rather than number an invoice by a guess', () => {
    expect(() => nepaliFiscalYear('2040-01-01T06:00:00Z')).toThrow();
  });
});
