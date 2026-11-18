import { describe, expect, it } from 'vitest';

import { emergencyNumberIn } from './emergency.js';
import { eventDetailsSchema } from './event.js';
import { TIME_ZONES, canonicalTimeZone, isTimeZone, timeZoneLabel } from './time-zones.js';

const JANUARY = new Date('2027-01-15T12:00:00Z');

describe('the zones an organiser picks from', () => {
  it('are all ones the runtime knows, each once', () => {
    expect(TIME_ZONES.filter((zone) => !isTimeZone(zone))).toEqual([]);
    expect(new Set(TIME_ZONES).size).toBe(TIME_ZONES.length);
  });

  it('are all canonical, so the list never offers an alias', () => {
    expect(TIME_ZONES.filter((zone) => canonicalTimeZone(zone) !== zone)).toEqual([]);
  });

  it.each([
    ['Asia/Katmandu', 'Asia/Kathmandu'],
    ['Asia/Calcutta', 'Asia/Kolkata'],
    ['Europe/Kiev', 'Europe/Kyiv'],
    ['Europe/London', 'Europe/London'],
  ])('store %s as %s', (alias, canonical) => {
    expect(canonicalTimeZone(alias)).toBe(canonical);
  });

  it.each([
    ['Asia/Kathmandu', 'Kathmandu (GMT+5:45)'],
    ['Europe/London', 'London (GMT)'],
    ['America/Argentina/Buenos_Aires', 'Buenos Aires (GMT-3)'],
  ])('label %s as %s', (zone, label) => {
    expect(timeZoneLabel(zone, JANUARY)).toBe(label);
  });
});

describe('an event saved with a legacy zone', () => {
  const details = {
    name: 'Dhun Nights',
    description: '',
    venueName: 'Jhamsikhel Music Hall',
    venueAddress: 'Jhamsikhel',
    city: 'Lalitpur',
  };

  it('is stored under the canonical id, so Bikram Sambat dates still show', () => {
    const parsed = eventDetailsSchema.parse({ ...details, timezone: 'Asia/Katmandu' });

    expect(parsed.timezone).toBe('Asia/Kathmandu');
  });

  it('rings the right emergency number even from a row the migration missed', () => {
    expect(emergencyNumberIn('Asia/Katmandu')).toBe('100');
  });
});
