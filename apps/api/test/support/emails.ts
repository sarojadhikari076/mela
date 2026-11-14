import type { EmailSite } from '@mela/emails';
import { type Mock, vi } from 'vitest';

import type { EmailSender, OutgoingEmail } from '#core/email/email-sender.js';

/**
 * A stand-in for `EmailSender` that records instead of sending. Doc 14, decision 333.
 *
 * **Why one place for it.** Every test that substitutes the sender takes it from here. The cast is
 * unavoidable — `EmailSender` is a class with private fields, so no object literal satisfies it —
 * but a cast in each test would make a method added to `EmailSender` a type error in no file at
 * all, and the tests would keep passing against a sender the product no longer has. One cast is
 * one place to break.
 *
 * A test can assert on call counts or read what was sent, because a mock's calls *are* the record:
 * `send` for the first style, `sent` for the second.
 *
 * `reset()` clears the record and keeps the resolved value, which `mockReset()` alone does not —
 * that drops the implementation, and the next send returns `undefined` where a `Promise` was
 * awaited.
 */
const EMAIL_SITE: EmailSite = {
  webUrl: 'http://localhost:3000',
  dashboardUrl: 'http://localhost:3001',
  social: [],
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
