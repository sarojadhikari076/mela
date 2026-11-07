import type { EmailSite } from '@ticketpulse/emails';
import { type Mock, vi } from 'vitest';

import type { EmailSender, OutgoingEmail } from '#core/email/email-sender.js';

/**
 * Doc 18's Phase 5, item 2. A stand-in for `EmailSender` that records instead of sending.
 *
 * **Why one place for it.** Fourteen tests substituted the sender, and each wrote its own
 * `{ send, site } as unknown as EmailSender`. The cast is unavoidable — `EmailSender` is a class
 * with private fields, so no object literal satisfies it — but fourteen of them meant a method
 * added to `EmailSender` would be a type error in no file at all, and the tests would keep passing
 * against a sender the product no longer has. One cast is one place to break.
 *
 * Six of those tests recorded with a `vi.fn` and asserted on call counts; the other six pushed
 * into a `sent` array and read `sent[0]?.subject`. Both are served here, because a mock's calls
 * *are* the record: `send` for the first style, `sent` for the second.
 *
 * `reset()` is the pair the `beforeEach` blocks were already writing by hand. It clears the record
 * and keeps the resolved value, which `mockReset()` alone does not — that drops the
 * implementation, and the next send returns `undefined` where a `Promise` was awaited.
 */
export const EMAIL_SITE: EmailSite = {
  webUrl: 'http://localhost:3000',
  dashboardUrl: 'http://localhost:3001',
};

export type FakeEmails = {
  /** The mock itself, for `expect(send).toHaveBeenCalledTimes(…)`. */
  readonly send: Mock<(email: OutgoingEmail) => Promise<void>>;
  /** Pass this where the real sender is injected. */
  readonly sender: EmailSender;
  /** Everything sent since the last `reset()`, oldest first. The same array throughout. */
  readonly sent: OutgoingEmail[];
  reset: () => void;
};

export function fakeEmails(): FakeEmails {
  const sent: OutgoingEmail[] = [];
  const send = vi.fn((email: OutgoingEmail) => {
    sent.push(email);

    return Promise.resolve();
  });

  return {
    send,
    sent,
    sender: { send, site: EMAIL_SITE } as unknown as EmailSender,
    // `mockClear` and not `mockReset`: the latter drops the implementation, and then nothing
    // reaches `sent` and an awaited send resolves to `undefined`.
    reset: () => {
      sent.length = 0;
      send.mockClear();
    },
  };
}
