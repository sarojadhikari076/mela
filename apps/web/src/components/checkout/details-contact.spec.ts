import { describe, expect, it } from 'vitest';

import { checkoutView } from '../../../test/checkouts';

import { asStored, contactProblemOf, phoneCountryFor } from './details-contact';

describe('asStored', () => {
  it.each([
    ['9812345678', 'NP', '+9779812345678'],
    ['981-234 5678', 'NP', '+9779812345678'],
    ['07400 123456', 'GB', '+447400123456'],
    ['+44 7400 123456', 'NP', '+447400123456'],
    ['0044 7400 123456', 'NP', '+447400123456'],
  ] as const)('reads %s in %s as the API stores it', (typed, country, stored) => {
    expect(asStored(typed, country)).toBe(stored);
  });
});

describe('contactProblemOf', () => {
  const sms = { email: '', phone: '9812345678', phoneCountry: 'NP', phoneChannel: 'SMS' } as const;

  it('asks for an email unless tickets go by SMS', () => {
    expect(contactProblemOf({ ...sms, phoneChannel: null }, null)).toEqual({
      field: 'email',
      key: 'errors.email',
    });
    expect(
      contactProblemOf({ ...sms, phoneChannel: null, email: 'ada@example.com' }, null),
    ).toBeNull();
  });

  it('asks for the code until the number on screen is the one proved', () => {
    expect(contactProblemOf(sms, null)?.key).toBe('sms.confirmFirst');
    expect(contactProblemOf(sms, '+9779800000000')?.key).toBe('sms.confirmFirst');
    expect(contactProblemOf(sms, '+9779812345678')).toBeNull();
  });
});

describe('phoneCountryFor', () => {
  it('starts where a proved number is, else in the event currency’s own country', () => {
    expect(phoneCountryFor(checkoutView({ phone: '+447400123456', isPhoneVerified: true }))).toBe(
      'GB',
    );
    expect(
      phoneCountryFor(
        checkoutView({ total: { amountMinor: 157_500, currency: 'NPR' }, sms: null }),
      ),
    ).toBe('NP');
  });
});
