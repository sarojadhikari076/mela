import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
  appliesTo,
  copyableCodes,
  customerHash,
  discountOf,
  isRedeemable,
  promoState,
  type PromoFacts,
} from './promo-rules.js';

const NOW = new Date('2027-01-15T12:00:00.000Z');

const facts: PromoFacts = {
  isActive: true,
  startsAt: null,
  endsAt: null,
  maxUses: null,
  used: 0,
};

describe('promoState', () => {
  it('is active with no limits', () => {
    expect(promoState(facts, NOW)).toBe('ACTIVE');
  });

  it.each([
    ['PAUSED', { isActive: false }],
    ['SCHEDULED', { startsAt: new Date('2027-02-01T00:00:00.000Z') }],
    ['ENDED', { endsAt: new Date('2027-01-01T00:00:00.000Z') }],
    ['USED_UP', { maxUses: 5, used: 5 }],
  ])('is %s', (state, change) => {
    expect(promoState({ ...facts, ...change }, NOW)).toBe(state);
  });

  it('counts the exact moment it starts as started, and the moment it ends as ended', () => {
    expect(promoState({ ...facts, startsAt: NOW }, NOW)).toBe('ACTIVE');
    expect(promoState({ ...facts, endsAt: NOW }, NOW)).toBe('ENDED');
  });

  it('says paused first, because that’s what the organiser can act on', () => {
    expect(promoState({ ...facts, isActive: false, maxUses: 1, used: 1 }, NOW)).toBe('PAUSED');
  });
});

describe('isRedeemable', () => {
  it('only allows an active code', () => {
    expect(isRedeemable(facts, NOW)).toBe(true);
    expect(isRedeemable({ ...facts, isActive: false }, NOW)).toBe(false);
    expect(isRedeemable({ ...facts, maxUses: 1, used: 1 }, NOW)).toBe(false);
  });
});

describe('appliesTo', () => {
  it('applies to every ticket in the basket with no restriction', () => {
    expect(appliesTo([], ['a', 'b'])).toEqual(['a', 'b']);
  });

  it('applies only to the tickets it names', () => {
    expect(appliesTo(['a'], ['a', 'b'])).toEqual(['a']);
  });

  it('is nothing when the basket has none of them', () => {
    expect(appliesTo(['c'], ['a', 'b'])).toEqual([]);
  });
});

describe('discountOf', () => {
  it('reads a percentage', () => {
    expect(discountOf('PERCENT', 1000)).toEqual({ type: 'PERCENT', percentBp: 1000 });
  });

  it('reads a fixed amount', () => {
    expect(discountOf('FIXED', 500)).toEqual({ type: 'FIXED', amountMinor: 500 });
  });
});

describe('customerHash', () => {
  const secret = 'a-signing-secret-of-at-least-thirty-two-characters';

  it('treats the same address the same, whatever its case or spacing', () => {
    expect(customerHash(' Buyer@Example.com ', secret)).toBe(
      customerHash('buyer@example.com', secret),
    );
  });

  it('separates different people', () => {
    expect(customerHash('a@example.com', secret)).not.toBe(customerHash('b@example.com', secret));
  });

  it('doesn’t contain the address', () => {
    expect(customerHash('buyer@example.com', secret)).not.toContain('buyer');
  });

  it('is not the plain SHA-256 of the address, which a dictionary reverses', () => {
    const plain = createHash('sha256').update('buyer@example.com').digest('hex');

    expect(customerHash('buyer@example.com', secret)).not.toBe(plain);
  });

  it('depends on the key, so a copy of the table is no use without it', () => {
    expect(customerHash('buyer@example.com', secret)).not.toBe(
      customerHash('buyer@example.com', `${secret}-another`),
    );
  });
});

describe('copyableCodes', () => {
  const copied = new Set(['kept']);

  it('keeps a code for every ticket, which stays that way', () => {
    expect(copyableCodes([{ code: 'ALL', ticketTypeIds: [] }], copied)).toEqual([
      { code: 'ALL', ticketTypeIds: [] },
    ]);
  });

  it('drops tickets that didn’t carry over', () => {
    expect(copyableCodes([{ code: 'A', ticketTypeIds: ['kept', 'gone'] }], copied)).toEqual([
      { code: 'A', ticketTypeIds: ['kept'] },
    ]);
  });

  it('drops a code with no tickets left, or it would apply to everything', () => {
    expect(copyableCodes([{ code: 'A', ticketTypeIds: ['gone'] }], copied)).toEqual([]);
  });
});
