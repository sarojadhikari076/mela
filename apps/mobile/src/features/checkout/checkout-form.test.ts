import { describe, expect, it } from '@jest/globals';
import { checkoutView } from '@mela/buyer-core/testing';

import { formFor, isProvedNumber, problemsOf, toDetails, type CheckoutForm } from './checkout-form';

const labelOf = (name: string, number: number) => `${name}, ticket ${String(number)}`;

function form(change: Partial<CheckoutForm> = {}): CheckoutForm {
  return { ...formFor(checkoutView(), null, labelOf), ...change };
}

describe('checkout’s form', () => {
  it('starts with the signed-in buyer’s name and address, so their tickets reach their account', () => {
    expect(
      formFor(
        checkoutView(),
        { name: 'Grace Brewster Hopper', email: 'grace@example.com' },
        labelOf,
      ),
    ).toMatchObject({
      firstName: 'Grace',
      lastName: 'Brewster Hopper',
      email: 'grace@example.com',
    });
  });

  it('keeps what the checkout already holds over the account’s', () => {
    expect(
      formFor(
        checkoutView({ firstName: 'Ada', email: 'ada@example.com' }),
        { name: 'Grace', email: 'g@example.com' },
        labelOf,
      ),
    ).toMatchObject({ firstName: 'Ada', email: 'ada@example.com' });
  });

  it('sends an address whole or not at all, and only the tickets someone named', () => {
    const details = toDetails(
      form({
        firstName: ' Ada ',
        lastName: 'Lovelace',
        email: 'ada@example.com',
        addressLine1: '1 Street',
        hasAddress: false,
        attendees: [
          { name: '', email: '', sendTicket: false },
          { name: 'Charles', email: '', sendTicket: false },
        ],
      }),
      checkoutView(),
      labelOf,
    );

    expect(details).toMatchObject({
      firstName: 'Ada',
      addressLine1: '',
      city: '',
      phoneChannel: null,
    });
    expect(details.attendees).toEqual([expect.objectContaining({ position: 1, name: 'Charles' })]);
  });
});

describe('checkout’s checks before anything is sent', () => {
  it('says what the API would refuse, against each field', () => {
    const checkout = checkoutView({ minimumAge: 18 });
    const details = toDetails(
      form({ hasAddress: true, addressLine1: '1 Street', country: 'GB', postcode: 'nope' }),
      checkout,
      labelOf,
    );

    expect(problemsOf(details, checkout).map(({ field }) => field)).toEqual([
      'firstName',
      'lastName',
      'city',
      'postcode',
      'email',
      'ageConfirmed',
    ]);
  });

  it('lets tickets go by SMS without an email only to a number proved here', () => {
    const sms = {
      countries: ['NP' as const],
      homeCountry: 'NP' as const,
      feeAtHome: { amountMinor: 500, currency: 'NPR' as const },
      feeAbroad: { amountMinor: 1_500, currency: 'NPR' as const },
    };
    const unproved = checkoutView({ sms });
    const proved = checkoutView({ sms, phone: '+9779841000001', isPhoneVerified: true });
    const buyer = form({
      firstName: 'Sita',
      lastName: 'Shrestha',
      phone: '9841000001',
      phoneCountry: 'NP',
      wantsSms: true,
    });

    expect(problemsOf(toDetails(buyer, unproved, labelOf), unproved)).toEqual([
      { field: 'wantsSms', key: 'smsFirst' },
    ]);
    expect(problemsOf(toDetails(buyer, proved, labelOf), proved)).toEqual([]);
    expect(isProvedNumber(buyer, proved)).toBe(true);
    expect(isProvedNumber({ ...buyer, phone: '9841000002' }, proved)).toBe(false);
  });

  it('asks for each required question’s answer', () => {
    const checkout = checkoutView({
      questions: [
        {
          id: '44444444-4444-4444-8444-444444444444',
          name: 'Dietary needs',
          description: '',
          type: 'TEXT',
          isRequired: true,
          isSensitive: false,
          choices: [],
          choiceIds: [],
          text: '',
        },
      ],
    });
    const details = toDetails(
      form({ firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' }),
      checkout,
      labelOf,
    );

    expect(problemsOf(details, checkout)).toEqual([
      { field: 'answers.44444444-4444-4444-8444-444444444444', key: 'answer' },
    ]);
  });
});
