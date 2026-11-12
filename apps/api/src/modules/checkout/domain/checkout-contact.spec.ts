import { describe, expect, it } from 'vitest';

import { contactOf, hasContact, hashPhoneCode, newPhoneCode } from './checkout-contact.js';
import { PhoneChannelNotOfferedError, PhoneNotTextableError } from './checkout-errors.js';

const SECRET = 'a-secret-that-is-long-enough-for-hmac-1234';
const CHECKOUT = '019a0000-0000-7000-8000-000000000001';
const NUMBER = '+9779812345678';
const PAID = { payableMinor: 150_000, canText: () => true };
const FREE = { ...PAID, payableMinor: 0 };

describe('hasContact', () => {
  const proved = { email: '', phoneChannel: 'SMS', phoneVerifiedAt: new Date() };

  it('accepts an email, on any order', () => {
    expect(hasContact({ ...proved, email: 'a@example.com' }, FREE)).toBe(true);
  });

  it('accepts a proved number on the SMS channel, with no email, on an order with a payment', () => {
    expect(hasContact(proved, PAID)).toBe(true);
  });

  it('refuses a number nobody proved', () => {
    expect(hasContact({ ...proved, phoneVerifiedAt: null }, PAID)).toBe(false);
  });

  it('refuses a proved number on a free order, which is email only', () => {
    expect(hasContact(proved, FREE)).toBe(false);
  });
});

describe('contactOf', () => {
  it('stores a number for SMS in one form, however it was typed', () => {
    expect(
      contactOf({ phone: '981-2345678', phoneCountry: 'NP', phoneChannel: 'SMS' }, PAID),
    ).toEqual({ phone: NUMBER, phoneChannel: 'SMS' });
  });

  it('reads a number in the country its field was set to', () => {
    expect(
      contactOf({ phone: '07400123456', phoneCountry: 'GB', phoneChannel: 'SMS' }, PAID),
    ).toEqual({ phone: '+447400123456', phoneChannel: 'SMS' });
  });

  it('keeps a textable number in one form even without SMS, so ticking it again keeps the proof', () => {
    expect(
      contactOf({ phone: '9812345678', phoneCountry: 'NP', phoneChannel: null }, FREE),
    ).toEqual({ phone: NUMBER, phoneChannel: null });
  });

  it('leaves any other number, with no paid channel, as the buyer typed it', () => {
    expect(
      contactOf({ phone: '02079460000', phoneCountry: 'GB', phoneChannel: null }, PAID),
    ).toEqual({ phone: '02079460000', phoneChannel: null });
    expect(contactOf({ phone: '0123456789', phoneChannel: null }, PAID)).toEqual({
      phone: '0123456789',
      phoneChannel: null,
    });
  });

  it('refuses SMS to a number Mela does not text', () => {
    for (const [phone, phoneCountry] of [
      ['02079460000', 'GB'],
      ['+919812345678', 'NP'],
      ['9812345678', undefined],
    ] as const) {
      expect(() => contactOf({ phone, phoneCountry, phoneChannel: 'SMS' }, PAID)).toThrow(
        PhoneNotTextableError,
      );
    }
  });

  it('refuses SMS on a free order, and to a number no gateway here texts', () => {
    const sms = { phone: '9812345678', phoneCountry: 'NP', phoneChannel: 'SMS' } as const;

    expect(() => contactOf(sms, FREE)).toThrow(PhoneChannelNotOfferedError);
    expect(() => contactOf(sms, { ...PAID, canText: () => false })).toThrow(
      PhoneChannelNotOfferedError,
    );
  });
});

describe('phone codes', () => {
  it('are six digits', () => {
    for (let index = 0; index < 50; index += 1) {
      expect(newPhoneCode()).toMatch(/^\d{6}$/);
    }
  });

  it('hash to the same value for the same checkout, number and code', () => {
    expect(hashPhoneCode(SECRET, { checkoutId: CHECKOUT, phone: NUMBER, code: '123456' })).toBe(
      hashPhoneCode(SECRET, { checkoutId: CHECKOUT, phone: NUMBER, code: '123456' }),
    );
  });

  it('open nothing for another number or another checkout', () => {
    const hash = hashPhoneCode(SECRET, { checkoutId: CHECKOUT, phone: NUMBER, code: '123456' });

    expect(
      hashPhoneCode(SECRET, { checkoutId: CHECKOUT, phone: '+9779800000000', code: '123456' }),
    ).not.toBe(hash);
    expect(
      hashPhoneCode(SECRET, {
        checkoutId: '019a0000-0000-7000-8000-000000000002',
        phone: NUMBER,
        code: '123456',
      }),
    ).not.toBe(hash);
  });
});
