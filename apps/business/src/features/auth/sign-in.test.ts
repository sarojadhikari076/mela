import { describe, expect, it, jest } from '@jest/globals';
import type { AuthMessages } from '@mela/contracts';

import { signInCalls } from './sign-in';

const MESSAGES: AuthMessages = {
  byCode: { INVALID_OTP: 'That code didn’t work.', INVALID_CODE: 'Not the app’s code.' },
  unreachable: 'No connection',
  tooManyAttempts: 'Too many tries',
};

type Reply = { data?: unknown; error: { code?: string; status: number } | null };

const WENT: Reply = { data: {}, error: null };

/** A call of Better Auth's client answering as told, which records what it was asked. */
const answering = (reply: Reply = WENT) =>
  jest.fn<(...args: unknown[]) => Promise<Reply>>(() => Promise.resolve(reply));

function authAnswering(overrides: Partial<Record<string, unknown>> = {}) {
  const auth = {
    emailOtp: { sendVerificationOtp: answering() },
    signIn: { emailOtp: answering() },
    twoFactor: {
      verifyTotp: answering(),
      verifyBackupCode: answering(),
    },
    $fetch: answering(),
    ...overrides,
  };

  return { auth, calls: signInCalls(auth, MESSAGES) };
}

describe('Mela Business’s ways in (ADR 0015)', () => {
  it('emails a sign-in code, and signs in or up with it', async () => {
    const { auth, calls } = authAnswering();

    expect(await calls.sendCode({ email: 'asha@example.com' })).toEqual({ problem: null });
    expect(await calls.signInWithCode({ email: 'asha@example.com' }, '482913')).toEqual({
      problem: null,
    });

    expect(auth.emailOtp.sendVerificationOtp).toHaveBeenCalledWith({
      email: 'asha@example.com',
      type: 'sign-in',
    });
    expect(auth.signIn.emailOtp).toHaveBeenCalledWith({
      email: 'asha@example.com',
      otp: '482913',
    });
  });

  it('texts a code to a mobile in its country, and signs in with it', async () => {
    const { auth, calls } = authAnswering();
    const mobile = { phone: '9841000001', country: 'NP' } as const;

    await calls.sendCode(mobile);
    await calls.signInWithCode(mobile, '123456');

    expect(auth.$fetch).toHaveBeenNthCalledWith(1, '/phone-number/send-otp', {
      method: 'POST',
      body: { phoneNumber: '9841000001', country: 'NP' },
    });
    expect(auth.$fetch).toHaveBeenNthCalledWith(2, '/phone-number/verify', {
      method: 'POST',
      body: { phoneNumber: '9841000001', country: 'NP', code: '123456' },
    });
  });

  it('says a refused code in the reader’s words, and no connection when the call throws', async () => {
    const refused = authAnswering({
      signIn: {
        emailOtp: answering({ error: { code: 'INVALID_OTP', status: 400 } }),
      },
    });
    const thrown = authAnswering({
      $fetch: jest.fn<(...args: unknown[]) => Promise<Reply>>(() =>
        Promise.reject(new Error('offline')),
      ),
    });

    expect(await refused.calls.signInWithCode({ email: 'a@b.co' }, '000000')).toEqual({
      problem: 'That code didn’t work.',
    });
    expect(await thrown.calls.sendCode({ phone: '9841000001', country: 'NP' })).toEqual({
      problem: 'No connection',
    });
  });

  it('passes the session for two-step by the app’s six digits, or else a backup code', async () => {
    const { auth, calls } = authAnswering();

    await calls.verifyTwoStep('123456');
    await calls.verifyTwoStep('abcde-12345');

    expect(auth.twoFactor.verifyTotp).toHaveBeenCalledWith({ code: '123456' });
    expect(auth.twoFactor.verifyBackupCode).toHaveBeenCalledWith({ code: 'abcde-12345' });
  });
});
