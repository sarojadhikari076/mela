import { describe, expect, it } from '@jest/globals';
import { checkoutView } from '@mela/buyer-core/testing';

import { stageOf } from './checkout-stage';

const known = { hasToken: true, isError: false, isRefused: false };

describe('what a checkout shows, read from the server’s own status', () => {
  it('is gone when this phone holds no token for it, or the API refuses the one it has', () => {
    expect(stageOf(checkoutView(), { ...known, hasToken: false })).toBe('missing');
    expect(stageOf(undefined, { ...known, isRefused: true })).toBe('missing');
  });

  it('waits for an answer, or says none came', () => {
    expect(stageOf(undefined, known)).toBe('loading');
    expect(stageOf(undefined, { ...known, isError: true })).toBe('unreachable');
  });

  it('is done only once the order exists', () => {
    expect(stageOf(checkoutView({ status: 'COMPLETED' }), known)).toBe('loading');
    expect(stageOf(checkoutView({ status: 'COMPLETED', orderCode: 'ML-3RBK8B' }), known)).toBe(
      'done',
    );
  });

  it('follows the hold’s end, a refund and a cancelling', () => {
    expect(stageOf(checkoutView({ status: 'EXPIRED' }), known)).toBe('ended');
    expect(stageOf(checkoutView({ status: 'REFUNDED' }), known)).toBe('refunded');
    expect(stageOf(checkoutView({ status: 'CANCELLED' }), known)).toBe('closed');
    expect(stageOf(checkoutView(), known)).toBe('open');
  });
});
