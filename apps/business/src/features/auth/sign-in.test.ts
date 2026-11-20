import { describe, expect, it, jest } from '@jest/globals';

import { signIn, type CodeArgs, type PasswordArgs, type SignInAuth } from './sign-in';

const MESSAGES = {
  byCode: {
    INVALID_EMAIL_OR_PASSWORD: 'wrong password',
    INVALID_CODE: 'wrong code',
    INVALID_BACKUP_CODE: 'wrong backup code',
  },
  unreachable: 'no connection',
  tooManyAttempts: 'too many',
};

type Fake = {
  password?: { data?: unknown; error: { code?: string; status?: number } | null };
  totp?: { error: { code?: string; status?: number } | null };
  backup?: { error: { code?: string; status?: number } | null };
  isOffline?: boolean;
};

function fakeAuth({ password, totp, backup, isOffline }: Fake) {
  const answer = (value: unknown) =>
    isOffline ? Promise.reject(new Error('offline')) : Promise.resolve(value);
  const auth = {
    signIn: {
      email: jest.fn((_fields: PasswordArgs) => answer(password ?? { data: {}, error: null })),
    },
    twoFactor: {
      verifyTotp: jest.fn((_fields: CodeArgs) => answer(totp ?? { error: null })),
      verifyBackupCode: jest.fn((_fields: CodeArgs) => answer(backup ?? { error: null })),
    },
  };

  return auth as typeof auth & SignInAuth;
}

const FIELDS = { email: 'manager@mela.com', password: 'Admin@123' };

describe('signing in', () => {
  it('signs in with a password alone when the account has no two-step', async () => {
    expect(await signIn(fakeAuth({}), FIELDS, MESSAGES)).toEqual({
      problem: null,
      needsCode: false,
    });
  });

  it('asks for a code when the account has two-step', async () => {
    const auth = fakeAuth({ password: { data: { twoFactorRedirect: true }, error: null } });

    expect(await signIn(auth, FIELDS, MESSAGES)).toEqual({ problem: null, needsCode: true });
  });

  it("says what was wrong in the person's words", async () => {
    const auth = fakeAuth({
      password: { error: { code: 'INVALID_EMAIL_OR_PASSWORD', status: 401 } },
    });

    expect(await signIn(auth, FIELDS, MESSAGES)).toEqual({
      problem: 'wrong password',
      needsCode: false,
    });
  });

  it('checks a six-digit code with the authenticator app', async () => {
    const auth = fakeAuth({});

    expect(await signIn(auth, { ...FIELDS, code: '123456' }, MESSAGES)).toEqual({
      problem: null,
      needsCode: false,
    });
    expect(auth.twoFactor.verifyTotp).toHaveBeenCalledWith({ code: '123456' });
    expect(auth.twoFactor.verifyBackupCode).not.toHaveBeenCalled();
  });

  it('takes anything else as a backup code', async () => {
    const auth = fakeAuth({ backup: { error: { code: 'INVALID_BACKUP_CODE', status: 401 } } });

    expect(await signIn(auth, { ...FIELDS, code: 'abcde-12345' }, MESSAGES)).toEqual({
      problem: 'wrong backup code',
      needsCode: true,
    });
    expect(auth.twoFactor.verifyBackupCode).toHaveBeenCalledWith({ code: 'abcde-12345' });
  });

  it('keeps asking for the code when it is wrong', async () => {
    const auth = fakeAuth({ totp: { error: { code: 'INVALID_CODE', status: 401 } } });

    expect(await signIn(auth, { ...FIELDS, code: '000000' }, MESSAGES)).toEqual({
      problem: 'wrong code',
      needsCode: true,
    });
  });

  it('says there is no connection when the call never answers', async () => {
    expect(await signIn(fakeAuth({ isOffline: true }), FIELDS, MESSAGES)).toEqual({
      problem: 'no connection',
      needsCode: false,
    });
  });

  it('says to wait after too many attempts', async () => {
    const auth = fakeAuth({ password: { error: { status: 429 } } });

    expect((await signIn(auth, FIELDS, MESSAGES)).problem).toBe('too many');
  });
});
