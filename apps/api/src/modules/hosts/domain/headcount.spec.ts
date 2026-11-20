import { smsSegments } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { guaranteeDeadline, headcountOf, inviteSms, isRsvpOpen } from './headcount.js';
import { signInvite, verifyInvite } from './invite-token.js';

const SECRET = 'a-test-secret-that-is-long-enough-for-hmac';
const HOUSEHOLD = '01937a8e-0000-7000-8000-000000000001';

describe('the guarantee deadline (decision 706’s rule)', () => {
  it('is the terms’ days before the function, that day still open', () => {
    expect(guaranteeDeadline('2026-11-30', 3)).toBe('2026-11-27');
    expect(guaranteeDeadline('2026-12-01', 0)).toBe('2026-12-01');
  });

  it('is unknown for a booking with no day or no terms', () => {
    expect(guaranteeDeadline(null, 3)).toBeNull();
    expect(guaranteeDeadline('2026-11-30', null)).toBeNull();
  });
});

describe('when a household may answer', () => {
  const standing = { status: 'CONFIRMED', date: '2026-11-30', guaranteeBy: '2026-11-27' } as const;

  it('is through the deadline, the day included', () => {
    expect(isRsvpOpen({ ...standing, today: '2026-11-26' })).toBe(true);
    expect(isRsvpOpen({ ...standing, today: '2026-11-27' })).toBe(true);
    expect(isRsvpOpen({ ...standing, today: '2026-11-28' })).toBe(false);
  });

  it('is through the function’s day when the terms set no deadline', () => {
    expect(isRsvpOpen({ ...standing, guaranteeBy: null, today: '2026-11-30' })).toBe(true);
    expect(isRsvpOpen({ ...standing, guaranteeBy: null, today: '2026-12-01' })).toBe(false);
  });

  it('is while the booking is held or confirmed, never once cancelled or over', () => {
    expect(isRsvpOpen({ ...standing, status: 'HELD', today: '2026-11-20' })).toBe(true);
    expect(isRsvpOpen({ ...standing, status: 'CANCELLED', today: '2026-11-20' })).toBe(false);
    expect(isRsvpOpen({ ...standing, status: 'COMPLETED', today: '2026-11-20' })).toBe(false);
  });
});

describe('the expected headcount', () => {
  it('sums the answers, and says who is yet to answer and how many they invite', () => {
    const headcount = headcountOf(
      [
        { invited: 5, rsvpCount: 4 },
        { invited: 3, rsvpCount: 0 },
        { invited: 6, rsvpCount: null },
        { invited: 2, rsvpCount: null },
      ],
      { guaranteeBy: '2026-11-27', isOpen: true, arrived: null },
    );

    expect(headcount).toEqual({
      households: 4,
      invited: 16,
      answered: 2,
      coming: 4,
      awaiting: 2,
      awaitingInvited: 8,
      guaranteeBy: '2026-11-27',
      isOpen: true,
      arrived: null,
    });
  });

  it('is all zeros before anyone is invited', () => {
    expect(headcountOf([], { guaranteeBy: null, isOpen: true, arrived: null })).toMatchObject({
      households: 0,
      coming: 0,
      awaiting: 0,
    });
  });
});

describe('a household’s link', () => {
  it('opens its own invitation and no other', () => {
    const key = signInvite(HOUSEHOLD, SECRET);

    expect(key).toHaveLength(16);
    expect(verifyInvite(HOUSEHOLD, key, SECRET)).toBe(true);
    expect(verifyInvite('01937a8e-0000-7000-8000-000000000002', key, SECRET)).toBe(false);
    expect(verifyInvite(HOUSEHOLD, key, `${SECRET}-rotated`)).toBe(false);
    expect(verifyInvite(HOUSEHOLD, 'not-a-key', SECRET)).toBe(false);
  });
});

describe('the invitation by SMS', () => {
  const link = `melatickets.com/ne/i/${HOUSEHOLD}#${signInvite(HOUSEHOLD, SECRET)}`;

  it('names the family and carries the link whole, in two Nepali SMS at most', () => {
    const text = inviteSms({ family: 'Shrestha family', link });

    expect(text).toContain('Shrestha family');
    expect(text.endsWith(link)).toBe(true);
    expect(smsSegments(text)).toBeLessThanOrEqual(2);
  });

  it('shortens the longest family name rather than the link', () => {
    const text = inviteSms({ family: 'श्रेष्ठ परिवार '.repeat(6).slice(0, 80), link });

    expect(text.endsWith(link)).toBe(true);
    expect(text).toContain('…');
    expect(smsSegments(text)).toBeLessThanOrEqual(2);
  });
});
