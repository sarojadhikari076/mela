import { describe, expect, it } from 'vitest';

import { isStartPageOffered, startPagesFor } from './preferences.js';

describe('the pages someone may open on', () => {
  it('offers Home alone to someone in no organisation yet', () => {
    expect(startPagesFor([])).toEqual(['HOME']);
  });

  it('offers Events to someone who sells tickets, and no venue pages', () => {
    expect(startPagesFor([{ offers: 'TICKETS' }])).toEqual(['HOME', 'EVENTS']);
  });

  it("offers a venue's calendar and bookings, and no Events", () => {
    expect(startPagesFor([{ offers: 'VENUE' }])).toEqual(['HOME', 'CALENDAR', 'BOOKINGS']);
  });

  it('offers every page across the organisations someone is in, in their set order', () => {
    expect(startPagesFor([{ offers: 'VENUE' }, { offers: 'TICKETS' }])).toEqual([
      'HOME',
      'EVENTS',
      'CALENDAR',
      'BOOKINGS',
    ]);
  });

  it('opens Home in any organisation', () => {
    expect(isStartPageOffered('HOME', 'VENUE')).toBe(true);
    expect(isStartPageOffered('HOME', 'TICKETS')).toBe(true);
  });

  it("doesn't open a page the organisation in use doesn't have", () => {
    expect(isStartPageOffered('CALENDAR', 'TICKETS')).toBe(false);
    expect(isStartPageOffered('EVENTS', 'VENUE')).toBe(false);
    expect(isStartPageOffered('BOOKINGS', 'BOTH')).toBe(true);
  });
});
