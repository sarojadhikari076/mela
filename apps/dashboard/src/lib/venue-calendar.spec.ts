import { adMonthSpan } from '@mela/i18n';
import { describe, expect, it } from 'vitest';

import { calendarHref, readCalendarState } from './venue-calendar';

const HALL = '00000000-0000-4000-8000-000000000001';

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

describe('the AD months a BS month spans', () => {
  it('names one or both months, and both years across a new year', () => {
    expect(adMonthSpan('2026-11-17', '2026-12-15', 'en')).toBe('Nov–Dec 2026');
    expect(adMonthSpan('2026-12-16', '2027-01-14', 'en')).toBe('Dec 2026–Jan 2027');
    expect(adMonthSpan('2026-11-02', '2026-11-29', 'en')).toBe('Nov 2026');
    expect(adMonthSpan('2026-11-17', '2026-12-15', 'ne')).toBe('नोभेम्बर–डिसेम्बर २०२६');
  });
});
