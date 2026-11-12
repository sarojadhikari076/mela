import { SMS_COUNTRY_CODES, type SmsCountry } from '@mela/contracts';
import { vi, type Mock } from 'vitest';

import { smsCountryOf, toTextableNumber } from '#core/sms/phone-numbers.js';
import type { OutgoingSms, SmsResult, SmsSender } from '#core/sms/sms-sender.js';

/**
 * A stand-in for `SmsSender` that records instead of texting, as `fakeEmails` does for email, and
 * routes by country as the real one does. One cast in one place, so a method added to `SmsSender`
 * breaks here rather than nowhere.
 */
export type FakeSms = {
  readonly send: Mock<(sms: OutgoingSms) => Promise<SmsResult>>;
  readonly sender: SmsSender;
  readonly sent: OutgoingSms[];
  /** Numbers the gateway refuses, as Sparrow and Twilio do an invalid receiver. */
  readonly refused: Set<string>;
  /** Countries with no gateway, as on a deployment missing one's credentials. */
  readonly offline: Set<SmsCountry>;
  /** The last code texted to this number, read from the SMS as a buyer would. */
  codeFor: (phone: string, country?: SmsCountry) => string | null;
  reset: () => void;
};

export function fakeSms(): FakeSms {
  const sent: OutgoingSms[] = [];
  const refused = new Set<string>();
  const offline = new Set<SmsCountry>();
  const providerFor = (to: string) => {
    const country = smsCountryOf(to);

    if (country === null || offline.has(country)) {
      return null;
    }

    return country === 'NP' ? 'SPARROW' : 'TWILIO';
  };
  const send = vi.fn((sms: OutgoingSms): Promise<SmsResult> => {
    const provider = providerFor(sms.to);

    if (provider === null || refused.has(sms.to)) {
      return Promise.resolve({
        outcome: 'REFUSED',
        provider: provider ?? 'MAILPIT',
        reason: 'Invalid Receiver',
      });
    }

    sent.push(sms);

    return Promise.resolve({ outcome: 'SENT', provider, reference: null });
  });
  const sender = {
    send,
    providerFor,
    canText: (to: string) => providerFor(to) !== null,
    get countries() {
      return SMS_COUNTRY_CODES.filter((country) => !offline.has(country));
    },
  };

  return {
    send,
    sent,
    refused,
    offline,
    sender: sender as unknown as SmsSender,
    codeFor: (phone, country = 'NP') => {
      const to = toTextableNumber(phone, country);
      const last = sent.filter((sms) => sms.to === to).at(-1);

      return /^(\d{6}) /.exec(last?.text ?? '')?.[1] ?? null;
    },
    reset: () => {
      sent.length = 0;
      refused.clear();
      offline.clear();
      send.mockClear();
    },
  };
}
