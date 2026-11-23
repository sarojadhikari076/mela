import { describe, expect, it } from 'vitest';

import { emailsOffAfter, preferencesOf, pushesOffAfter } from './preferences.js';

describe('a person’s preferences', () => {
  it('are every default when nothing was ever chosen', () => {
    expect(preferencesOf(null)).toEqual({
      startPage: 'HOME',
      emails: { URGENT_ISSUE: true, PUBLISH_FAILED: true, REFUNDS_OWED: true, PAYOUT_SENT: true },
      pushes: {
        NEW_ENQUIRY: true,
        PAYMENT_DUE: true,
        MORNING_FUNCTIONS: true,
        FIRST_SALE: true,
        SOLD_OUT: true,
        NEW_ISSUE: true,
      },
    });
  });

  it('say an email is on unless it was switched off', () => {
    expect(
      preferencesOf({ startPage: 'BOOKINGS', emailsOff: ['PAYOUT_SENT'], pushesOff: [] }).emails,
    ).toMatchObject({ PAYOUT_SENT: false, REFUNDS_OWED: true });
  });

  it('keep only what is switched off, once each, whatever order the switches come in', () => {
    expect(emailsOffAfter([], { REFUNDS_OWED: false })).toEqual(['REFUNDS_OWED']);
    expect(emailsOffAfter(['REFUNDS_OWED'], { REFUNDS_OWED: false })).toEqual(['REFUNDS_OWED']);
    expect(
      emailsOffAfter(['REFUNDS_OWED', 'PAYOUT_SENT'], { REFUNDS_OWED: true, URGENT_ISSUE: false }),
    ).toEqual(['URGENT_ISSUE', 'PAYOUT_SENT']);
  });

  it('leave a switch nobody mentioned as it was', () => {
    expect(emailsOffAfter(['PUBLISH_FAILED'], {})).toEqual(['PUBLISH_FAILED']);
  });

  it('say a push is on unless it was switched off, and keep only those off (decision 1001)', () => {
    expect(
      preferencesOf({ startPage: 'HOME', emailsOff: [], pushesOff: ['MORNING_FUNCTIONS'] }).pushes,
    ).toEqual({
      NEW_ENQUIRY: true,
      PAYMENT_DUE: true,
      MORNING_FUNCTIONS: false,
      FIRST_SALE: true,
      SOLD_OUT: true,
      NEW_ISSUE: true,
    });
    expect(pushesOffAfter([], { NEW_ENQUIRY: false })).toEqual(['NEW_ENQUIRY']);
    expect(
      pushesOffAfter(['MORNING_FUNCTIONS', 'NEW_ENQUIRY'], {
        NEW_ENQUIRY: true,
        PAYMENT_DUE: false,
      }),
    ).toEqual(['PAYMENT_DUE', 'MORNING_FUNCTIONS']);
  });
});
