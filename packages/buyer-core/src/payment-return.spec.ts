import { describe, expect, it } from 'vitest';

import { paymentReturn } from './payment-return.js';

const from = (query: string) => paymentReturn(new URLSearchParams(query));

describe('paymentReturn', () => {
  it('says nothing when the buyer has not been away to pay', () => {
    expect(from('')).toBeNull();
  });

  it("waits for Stripe's word unless the bank refused", () => {
    expect(from('redirect_status=succeeded')).toBe('AWAITING');
    expect(from('redirect_status=pending')).toBe('AWAITING');
    expect(from('redirect_status=failed')).toBe('DECLINED');
  });

  it("waits for Khalti's word unless the buyer left without paying", () => {
    expect(from('pidx=p1&status=Completed&transaction_id=t1')).toBe('AWAITING');
    expect(from('pidx=p1&status=Pending')).toBe('AWAITING');
    expect(from('pidx=p1&status=User%20canceled&transaction_id=')).toBe('LEFT');
    expect(from('pidx=p1&status=Expired')).toBe('LEFT');
  });

  it("waits for eSewa's word unless the buyer came back without paying", () => {
    expect(from('data=eyJzdGF0dXMiOiJDT01QTEVURSJ9')).toBe('AWAITING');
    expect(from('payment=failed')).toBe('LEFT');
    expect(from('payment=failed?data=eyJzdGF0dXMiOiJDQU5DRUxFRCJ9')).toBe('LEFT');
  });

  it('leaves a status it does not know to the API', () => {
    expect(from('pidx=p1&status=Something%20new')).toBe('AWAITING');
  });
});
