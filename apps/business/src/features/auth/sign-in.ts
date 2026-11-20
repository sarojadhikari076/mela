import { authFailureMessage, type AuthFailure, type AuthMessages } from '@mela/contracts';

/** `needsCode` means the account has two-step and there is no session yet. */
export type SignInResult = { problem: string | null; needsCode: boolean };

export type SignInFields = { email: string; password: string; code?: string };

type Answer = { data?: unknown; error: AuthFailure | null };

export type PasswordArgs = { email: string; password: string };
export type CodeArgs = { code: string };

/** The parts of Better Auth's client a sign-in uses, so tests can stand in for it. */
export type SignInAuth = {
  signIn: { email: (fields: PasswordArgs) => Promise<Answer> };
  twoFactor: {
    verifyTotp: (fields: CodeArgs) => Promise<Answer>;
    verifyBackupCode: (fields: CodeArgs) => Promise<Answer>;
  };
};

/** A code from an authenticator app is six digits; anything else is taken as a backup code. */
const APP_CODE = /^\d{6}$/;

async function attempt(call: () => Promise<Answer>, messages: AuthMessages) {
  try {
    const { data, error } = await call();

    return { data, problem: error ? authFailureMessage(error, messages) : null };
  } catch {
    return { data: undefined, problem: messages.unreachable };
  }
}

/**
 * Signs in as the door app does: the password first, then, for an account with two-step, the code
 * from the authenticator app or one of the backup codes, which the dashboard also takes.
 */
export async function signIn(
  auth: SignInAuth,
  { email, password, code }: SignInFields,
  messages: AuthMessages,
): Promise<SignInResult> {
  if (code !== undefined) {
    const verify = APP_CODE.test(code)
      ? () => auth.twoFactor.verifyTotp({ code })
      : () => auth.twoFactor.verifyBackupCode({ code });
    const { problem } = await attempt(verify, messages);

    return { problem, needsCode: problem !== null };
  }

  const { data, problem } = await attempt(() => auth.signIn.email({ email, password }), messages);
  const needsCode =
    typeof data === 'object' &&
    data !== null &&
    'twoFactorRedirect' in data &&
    data.twoFactorRedirect === true;

  return { problem, needsCode: problem === null && needsCode };
}
