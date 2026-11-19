import { describe, expect, it } from 'vitest';

import { paidWithOf } from './payments.js';

/** Decision 866: what a buyer's ticket page says about how the order was paid. */
describe('paidWithOf', () => {
  it('calls anything Stripe took a card, Apple Pay and Google Pay included', () => {
    expect(paidWithOf({ paymentProvider: 'STRIPE', doorPayment: null })).toBe('CARD');
  });

  it('names a wallet by itself', () => {
    expect(paidWithOf({ paymentProvider: 'KHALTI', doorPayment: null })).toBe('KHALTI');
    expect(paidWithOf({ paymentProvider: 'ESEWA', doorPayment: null })).toBe('ESEWA');
  });

  it('says how the box office was paid', () => {
    expect(paidWithOf({ paymentProvider: null, doorPayment: 'CASH' })).toBe('CASH');
    expect(paidWithOf({ paymentProvider: null, doorPayment: 'QR' })).toBe('QR');
    expect(paidWithOf({ paymentProvider: null, doorPayment: 'CARD' })).toBe('CARD');
  });

  it('says nothing for a free order, a guest, or a value it has never heard of', () => {
    expect(paidWithOf({ paymentProvider: null, doorPayment: null })).toBeNull();
    expect(paidWithOf({ paymentProvider: 'PAYPAL', doorPayment: null })).toBeNull();
  });
});
