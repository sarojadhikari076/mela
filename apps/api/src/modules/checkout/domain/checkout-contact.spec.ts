import { describe, expect, it } from 'vitest';

import {
  contactOf,
  hasContact,
  hashPhoneCode,
  newPhoneCode,
  offeredChannels,
} from './checkout-contact.js';
import { PhoneChannelNotOfferedError, PhoneNotNepaliError } from './checkout-errors.js';

const SECRET = 'a-secret-that-is-long-enough-for-hmac-1234';
const CHECKOUT = '019a0000-0000-7000-8000-000000000001';
const NUMBER = '+9779812345678';

describe('offeredChannels', () => {
  it('keeps what the organiser chose when the server can send SMS', () => {
    expect(offeredChannels(['EMAIL', 'SMS'], true)).toEqual(['EMAIL', 'SMS']);
  });

  it('drops SMS where the server cannot send it', () => {
    expect(offeredChannels(['EMAIL', 'SMS'], false)).toEqual(['EMAIL']);
  });

  it('falls back to email rather than leave a checkout with no way to send tickets', () => {
    expect(offeredChannels(['SMS'], false)).toEqual(['EMAIL']);
  });
});

describe('hasContact', () => {
  const email = { ticketChannels: ['EMAIL'], email: 'a@example.com', phoneChannel: null };

  it('accepts an email where email is offered', () => {
    expect(hasContact({ ...email, phoneVerifiedAt: null })).toBe(true);
  });

  it('accepts a proved number on the SMS channel, with no email', () => {
    expect(
      hasContact({
        ticketChannels: ['EMAIL', 'SMS'],
        email: '',
        phoneChannel: 'SMS',
        phoneVerifiedAt: new Date(),
      }),
    ).toBe(true);
  });

  it('refuses a number nobody proved', () => {
    expect(
      hasContact({
        ticketChannels: ['EMAIL', 'SMS'],
        email: '',
        phoneChannel: 'SMS',
        phoneVerifiedAt: null,
      }),
    ).toBe(false);
  });

  it('refuses an email when the organiser turned email off', () => {
    expect(hasContact({ ...email, ticketChannels: ['SMS'], phoneVerifiedAt: null })).toBe(false);
  });

  it('refuses a proved number on a channel the checkout was never offered', () => {
    expect(
      hasContact({
        ticketChannels: ['EMAIL'],
        email: '',
        phoneChannel: 'SMS',
        phoneVerifiedAt: new Date(),
      }),
    ).toBe(false);
  });
});

describe('contactOf', () => {
  it('stores a number for SMS in one form, however it was typed', () => {
    expect(contactOf(['EMAIL', 'SMS'], { phone: '9812345678', phoneChannel: 'SMS' })).toEqual({
      phone: NUMBER,
      phoneChannel: 'SMS',
    });
  });

  it('leaves a number with no paid channel as the buyer typed it', () => {
    expect(contactOf(['EMAIL'], { phone: '07700900123', phoneChannel: null })).toEqual({
      phone: '07700900123',
      phoneChannel: null,
    });
  });

  it('refuses a channel the checkout was not offered', () => {
    expect(() => contactOf(['EMAIL'], { phone: '9812345678', phoneChannel: 'SMS' })).toThrow(
      PhoneChannelNotOfferedError,
    );
  });

  it('refuses SMS to a number that is not a Nepali mobile', () => {
    expect(() =>
      contactOf(['EMAIL', 'SMS'], { phone: '+447700900123', phoneChannel: 'SMS' }),
    ).toThrow(PhoneNotNepaliError);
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
