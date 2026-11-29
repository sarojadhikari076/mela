import type { AuthMessages } from '@mela/contracts';
import {
  attemptAuth,
  codeSignInCalls,
  type AuthAnswer,
  type CodeSignInAuth,
} from '@mela/native/code-sign-in';

type TwoStepArgs = { code: string };

/** The parts of Better Auth's client Mela Business uses: the code, then two-step on its session. */
export type SignInAuth = CodeSignInAuth & {
  twoFactor: {
    verifyTotp: (body: TwoStepArgs) => Promise<AuthAnswer>;
    verifyBackupCode: (body: TwoStepArgs) => Promise<AuthAnswer>;
  };
};

/** A code from an authenticator app is six digits; anything else is taken as a backup code. */
const APP_CODE = /^\d{6}$/;

/**
 * Mela Business's ways in (ADR 0015): the code sign-in both apps share, and two-step, a second call
 * on the session the code made, for an owner's, an admin's or finance's protected work.
 */
export function signInCalls(auth: SignInAuth, messages: AuthMessages) {
  return {
    ...codeSignInCalls(auth, messages),
    /** The authenticator app's six digits, or else a backup code, for the session in use. */
    verifyTwoStep: (code: string) =>
      attemptAuth(
        () =>
          APP_CODE.test(code)
            ? auth.twoFactor.verifyTotp({ code })
            : auth.twoFactor.verifyBackupCode({ code }),
        messages,
      ),
  };
}

export type SignInCalls = ReturnType<typeof signInCalls>;
