import { describe, expect, it } from 'vitest';

import { formatDayMonthIn } from './bikram-sambat.js';
import {
  dateLeafIn,
  formatDateIn,
  formatDateTimeIn,
  formatLongDateIn,
  formatTimeIn,
} from './dates-in.js';

const AT = '2026-04-14T17:00:00Z';
const LONDON = { timeZone: 'Europe/London' };

describe('a record’s date in the reader’s language', () => {
  it('writes English as the dashboard always has', () => {
    expect(formatDateIn(AT, { ...LONDON, language: 'en' })).toBe('14 Apr 2026');
    expect(formatLongDateIn(AT, { ...LONDON, language: 'en' })).toBe('Tue, 14 Apr 2026');
    expect(formatTimeIn(AT, { ...LONDON, language: 'en' })).toBe('18:00');
    expect(formatDateTimeIn(AT, { ...LONDON, language: 'en' })).toBe('14 Apr 2026, 18:00 BST');
  });

  it('writes Nepali in Nepal’s order and digits, the zone as English writes it', () => {
    expect(formatDateIn(AT, { ...LONDON, language: 'ne' })).toBe('२०२६ अप्रिल १४');
    expect(formatLongDateIn(AT, { ...LONDON, language: 'ne' })).toBe('२०२६ अप्रिल १४, मङ्गल');
    expect(formatTimeIn(AT, { ...LONDON, language: 'ne' })).toBe('१८:००');
    expect(formatDateTimeIn(AT, { ...LONDON, language: 'ne' })).toBe('२०२६ अप्रिल १४, १८:०० BST');
  });

  it('reads the UK’s clock when no zone is given', () => {
    expect(formatDateIn('2026-12-31T23:30:00Z', { language: 'en' })).toBe('31 Dec 2026');
  });
});

describe('a recent day in a list', () => {
  it('leaves the year out, in either language', () => {
    expect(formatDayMonthIn(AT, { ...LONDON, language: 'en' })).toBe('14 Apr');
    expect(formatDayMonthIn(AT, { ...LONDON, language: 'ne' })).toBe('अप्रिल १४');
  });
});

describe('a day as a calendar leaf', () => {
  it('gives the month, date and weekday short, in the zone it happens in', () => {
    expect(dateLeafIn(AT, { ...LONDON, language: 'en' })).toEqual({
      month: 'Apr',
      day: '14',
      weekday: 'Tue',
    });
  });

  it('writes them in Nepali for a Nepali reader', () => {
    expect(dateLeafIn(AT, { ...LONDON, language: 'ne' })).toEqual({
      month: 'अप्रिल',
      day: '१४',
      weekday: 'मङ्गल',
    });
  });

  it('turns the day where the event is, not where the phone is', () => {
    // 20:00 in London on the 14th is past midnight in Kathmandu.
    const late = '2026-04-14T19:00:00Z';

    expect(dateLeafIn(late, { timeZone: 'Asia/Kathmandu', language: 'en' }).day).toBe('15');
  });
});
