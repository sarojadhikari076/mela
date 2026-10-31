import { describe, expect, it } from 'vitest';

import { attentionKindFor, type AttentionFacts } from './attention.js';

const NOW = new Date('2027-01-15T12:00:00.000Z');

const facts = (change: Partial<AttentionFacts> = {}): AttentionFacts => ({
  salesState: 'ON_SALE',
  available: 500,
  capacity: 1000,
  salesEndsAt: null,
  ...change,
});

describe('attentionKindFor', () => {
  it('stays quiet about a healthy ticket', () => {
    expect(attentionKindFor(facts(), NOW)).toBeNull();
  });

  it('flags a sold-out or paused ticket', () => {
    expect(attentionKindFor(facts({ salesState: 'SOLD_OUT' }), NOW)).toBe('SOLD_OUT');
    expect(attentionKindFor(facts({ salesState: 'PAUSED' }), NOW)).toBe('PAUSED');
  });

  it('flags low stock at a tenth of capacity, not above it', () => {
    expect(attentionKindFor(facts({ available: 100 }), NOW)).toBe('LOW_STOCK');
    expect(attentionKindFor(facts({ available: 101 }), NOW)).toBeNull();
  });

  it('flags sales ending within a week, not further out or already over', () => {
    const endingIn = (days: number) => new Date(NOW.getTime() + days * 86_400_000);

    expect(attentionKindFor(facts({ salesEndsAt: endingIn(7) }), NOW)).toBe('SALES_ENDING');
    expect(attentionKindFor(facts({ salesEndsAt: endingIn(8) }), NOW)).toBeNull();
    expect(attentionKindFor(facts({ salesEndsAt: endingIn(-1) }), NOW)).toBeNull();
  });

  it('prefers low stock to a closing window, because stock is the sooner limit', () => {
    const salesEndsAt = new Date(NOW.getTime() + 86_400_000);

    expect(attentionKindFor(facts({ available: 10, salesEndsAt }), NOW)).toBe('LOW_STOCK');
  });

  it('ignores anything else that is not on sale', () => {
    for (const salesState of ['DRAFT', 'ARCHIVED', 'READY', 'SCHEDULED', 'ENDED'] as const) {
      expect(attentionKindFor(facts({ salesState, available: 1 }), NOW)).toBeNull();
    }
  });
});
