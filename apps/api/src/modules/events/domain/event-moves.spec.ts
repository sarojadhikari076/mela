import { describe, expect, it } from 'vitest';

import { movesItsBuyers, type EventPlace } from './event-moves.js';

const BEFORE: EventPlace = {
  status: 'PUBLISHED',
  venueName: 'Riverside Field',
  venueAddress: '1 River Lane',
  city: 'Bristol',
  occurrences: [
    { startsAt: new Date('2026-12-05T18:00:00Z'), endsAt: new Date('2026-12-05T23:00:00Z') },
  ],
};

const SAME = {
  venueName: 'Riverside Field',
  venueAddress: '1 River Lane',
  city: 'Bristol',
  startsAt: '2026-12-05T18:00:00.000Z',
  endsAt: '2026-12-05T23:00:00.000Z',
};

describe('an edit that moves an event its buyers hold tickets for (decision 1050)', () => {
  it('is a new start, end or place on an event on sale', () => {
    expect(movesItsBuyers(BEFORE, { ...SAME, startsAt: '2026-12-06T18:00:00Z' })).toBe(true);
    expect(movesItsBuyers(BEFORE, { ...SAME, endsAt: '2026-12-06T01:00:00+00:00' })).toBe(true);
    expect(movesItsBuyers(BEFORE, { ...SAME, venueName: 'Castle Park' })).toBe(true);
    expect(movesItsBuyers(BEFORE, { ...SAME, city: 'Bath' })).toBe(true);
  });

  it('is not the same moment written another way, nor a space typed at the end', () => {
    expect(movesItsBuyers(BEFORE, { ...SAME, startsAt: '2026-12-05T18:00:00+00:00' })).toBe(false);
    expect(movesItsBuyers(BEFORE, { ...SAME, venueName: 'Riverside Field ' })).toBe(false);
  });

  it('is never a draft’s, which nobody holds tickets for', () => {
    expect(movesItsBuyers({ ...BEFORE, status: 'DRAFT' }, { ...SAME, city: 'Bath' })).toBe(false);
  });
});
