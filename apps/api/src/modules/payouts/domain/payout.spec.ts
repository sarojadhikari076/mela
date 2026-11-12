import { describe, expect, it } from 'vitest';

import {
  PayoutNotAllowedError,
  PayoutNotMovableError,
  PayoutTooLargeError,
} from './payout-errors.js';
import { checkAsk, move, returnsMoney } from './payout.js';

describe('a payout moving along', () => {
  it('goes from asked, to approved, to sent, to paid', () => {
    expect(move('REQUESTED', 'APPROVED')).toBe('APPROVED');
    expect(move('APPROVED', 'SENT')).toBe('SENT');
    expect(move('SENT', 'PAID')).toBe('PAID');
  });

  it('can be cancelled until it is sent, and can fail once it is', () => {
    expect(move('REQUESTED', 'CANCELLED')).toBe('CANCELLED');
    expect(move('APPROVED', 'CANCELLED')).toBe('CANCELLED');
    expect(move('SENT', 'FAILED')).toBe('FAILED');
    expect(() => move('SENT', 'CANCELLED')).toThrow(PayoutNotMovableError);
  });

  it('never moves once it is finished, and never skips approval', () => {
    for (const done of ['PAID', 'FAILED', 'CANCELLED'] as const) {
      expect(() => move(done, 'APPROVED')).toThrow(PayoutNotMovableError);
    }

    expect(() => move('REQUESTED', 'SENT')).toThrow(PayoutNotMovableError);
  });

  it('gives the money back to the organiser only when cancelled or failed', () => {
    expect(returnsMoney('CANCELLED')).toBe(true);
    expect(returnsMoney('FAILED')).toBe(true);
    expect(returnsMoney('PAID')).toBe(false);
  });
});

describe('how much can be asked for', () => {
  const ask = { availableMinor: 100_000n, advanceLimitMinor: 0n, canBePaid: true };

  it('is anything up to what is available', () => {
    expect(() => {
      checkAsk({ ...ask, amountMinor: 100_000n });
    }).not.toThrow();
    expect(() => {
      checkAsk({ ...ask, amountMinor: 100_001n });
    }).toThrow(PayoutTooLargeError);
  });

  it('can go below nothing by the advance a trusted organiser is allowed', () => {
    expect(() => {
      checkAsk({ ...ask, advanceLimitMinor: 50_000n, amountMinor: 150_000n });
    }).not.toThrow();
  });

  it('is never nothing, and nothing at all for an organiser nobody has checked', () => {
    expect(() => {
      checkAsk({ ...ask, amountMinor: 0n });
    }).toThrow(PayoutTooLargeError);
    expect(() => {
      checkAsk({ ...ask, canBePaid: false, amountMinor: 1n });
    }).toThrow(PayoutNotAllowedError);
  });
});
