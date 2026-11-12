import { toNepaliMobile } from '@mela/contracts';
import { vi, type Mock } from 'vitest';

import type { OutgoingSms, SmsResult, SmsSender } from '#core/sms/sms-sender.js';

/**
 * A stand-in for `SmsSender` that records instead of texting, as `fakeEmails` does for email. One
 * cast in one place, so a method added to `SmsSender` breaks here rather than nowhere.
 */
export type FakeSms = {
  readonly send: Mock<(sms: OutgoingSms) => Promise<SmsResult>>;
  readonly sender: SmsSender;
  readonly sent: OutgoingSms[];
  /** Numbers the gateway refuses, as Sparrow does an invalid receiver. */
  readonly refused: Set<string>;
  /** The last code texted to this number, read from the SMS as a buyer would. */
  codeFor: (phone: string) => string | null;
  reset: () => void;
};

export function fakeSms(): FakeSms {
  const sent: OutgoingSms[] = [];
  const refused = new Set<string>();
  const send = vi.fn((sms: OutgoingSms): Promise<SmsResult> => {
    if (refused.has(sms.to)) {
      return Promise.resolve({
        outcome: 'REFUSED',
        provider: 'SPARROW',
        reason: 'Invalid Receiver',
      });
    }

    sent.push(sms);

    return Promise.resolve({ outcome: 'SENT', provider: 'SPARROW', reference: null });
  });

  return {
    send,
    sent,
    refused,
    sender: { send, isAvailable: true, provider: 'SPARROW' } as unknown as SmsSender,
    codeFor: (phone) => {
      const to = toNepaliMobile(phone);
      const last = sent.filter((sms) => sms.to === to).at(-1);

      return /^(\d{6}) /.exec(last?.text ?? '')?.[1] ?? null;
    },
    reset: () => {
      sent.length = 0;
      refused.clear();
      send.mockClear();
    },
  };
}
