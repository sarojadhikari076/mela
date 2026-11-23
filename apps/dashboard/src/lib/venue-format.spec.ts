import { endsNextDay, shiftEnd } from '@mela/contracts';
import { parsePercent, percentFieldText } from '@mela/i18n';
import { describe, expect, it } from 'vitest';

import { clockTime, minutesOf, percentText, timeOf } from './venue-format';

describe('a shift’s times', () => {
  it('read a time of day as minutes after midnight, and back', () => {
    expect(minutesOf('18:30')).toBe(1_110);
    expect(minutesOf('7:05')).toBe(425);
    expect(minutesOf('24:00')).toBeNull();
    expect(minutesOf('noon')).toBeNull();
    expect(timeOf(1_110)).toBe('18:30');
  });

  it('run past midnight when the end is at or before the start (decision 672)', () => {
    expect(shiftEnd(18 * 60, 23 * 60)).toBe(23 * 60);
    expect(shiftEnd(18 * 60, 60)).toBe(25 * 60);
    expect(shiftEnd(600, 600)).toBe(600 + 1_440);
    expect(endsNextDay(25 * 60)).toBe(true);
    expect(endsNextDay(22 * 60)).toBe(false);
    expect(timeOf(25 * 60)).toBe('01:00');
  });
});

describe('a percentage', () => {
  it('is kept as basis points, to two places and no more than 100%', () => {
    expect(parsePercent('25')).toBe(2_500);
    expect(parsePercent(' 12.5 ')).toBe(1_250);
    expect(parsePercent('100')).toBe(10_000);
    expect(parsePercent('100.01')).toBeNull();
    expect(parsePercent('-5')).toBeNull();
    expect(parsePercent('12.345')).toBeNull();
    expect(percentFieldText(1_250)).toBe('12.5');
  });
});

describe('what a list says', () => {
  it('writes a time of day the same on the server and in any browser', () => {
    expect(clockTime(18 * 60, 'en')).toBe('6:00 pm');
    expect(clockTime(0, 'en')).toBe('12:00 am');
    expect(clockTime(12 * 60 + 30, 'en')).toBe('12:30 pm');
    expect(clockTime(25 * 60, 'en')).toBe('1:00 am');
    expect(clockTime(18 * 60, 'ne')).toBe('१८:००');
  });

  it('writes a rise as a percentage, in Nepali digits for Nepali', () => {
    expect(percentText(2_500, 'en')).toBe('25%');
    expect(percentText(1_250, 'ne')).toBe('१२.५%');
  });
});
