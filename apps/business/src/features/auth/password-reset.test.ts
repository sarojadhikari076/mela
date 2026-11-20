import { describe, expect, it, jest } from '@jest/globals';
import type { AuthMessages } from '@mela/contracts';

import { requestPasswordReset, resetPassword, type PasswordResetAuth } from './password-reset';

const MESSAGES: AuthMessages = {
  byCode: { INVALID_TOKEN: 'This link has expired or been used.' },
  unreachable: 'No connection.',
  tooManyAttempts: 'Too many attempts.',
};

type Answer = Awaited<ReturnType<PasswordResetAuth['resetPassword']>>;

function authAnswering(answer: Answer | Error) {
  const call = (_body: object) =>
    answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);

  return {
    requestPasswordReset: jest.fn(call),
    resetPassword: jest.fn(call),
  } satisfies PasswordResetAuth;
}

describe('asking for a reset link', () => {
  it('asks the API with the address, and says nothing went wrong', async () => {
    const auth = authAnswering({ error: null });

    expect(await requestPasswordReset(auth, 'manager@mela.com', MESSAGES)).toBeNull();
    expect(auth.requestPasswordReset).toHaveBeenCalledWith({ email: 'manager@mela.com' });
  });

  it('says to wait when asked too often, and to find signal when the call fails', async () => {
    expect(
      await requestPasswordReset(authAnswering({ error: { status: 429 } }), 'a@b.co', MESSAGES),
    ).toBe('Too many attempts.');
    expect(
      await requestPasswordReset(authAnswering(new Error('offline')), 'a@b.co', MESSAGES),
    ).toBe('No connection.');
  });
});

describe('choosing a new password', () => {
  it("sends the link's token with the new password", async () => {
    const auth = authAnswering({ error: null });

    expect(
      await resetPassword(auth, { token: 'from-the-link', password: 'a-long-new-one' }, MESSAGES),
    ).toEqual({ problem: null, isExpired: false });
    expect(auth.resetPassword).toHaveBeenCalledWith({
      token: 'from-the-link',
      newPassword: 'a-long-new-one',
    });
  });

  it('tells a used or old link apart, so only a new one is offered', async () => {
    const auth = authAnswering({ error: { status: 400, code: 'INVALID_TOKEN' } });

    expect(
      await resetPassword(auth, { token: 'old', password: 'a-long-new-one' }, MESSAGES),
    ).toEqual({ problem: 'This link has expired or been used.', isExpired: true });
  });

  it("keeps the link when there's no connection, to try again", async () => {
    const auth = authAnswering(new Error('offline'));

    expect(
      await resetPassword(auth, { token: 'fresh', password: 'a-long-new-one' }, MESSAGES),
    ).toEqual({ problem: 'No connection.', isExpired: false });
  });
});
