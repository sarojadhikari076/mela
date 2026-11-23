import { authFailureMessage, type AuthFailure, type AuthMessages } from '@mela/contracts';

import type { CodeContact } from '../../shared/use-contact-code';

type Answer = { data?: unknown; error: AuthFailure | null };

type EmailCodeArgs = { email: string; type: 'sign-in' };
type EmailSignInArgs = { email: string; otp: string };
type PasswordArgs = { email: string; password: string };
type TwoStepArgs = { code: string };
type FetchArgs = { method: 'POST'; body: Record<string, string> };

type EmailOtp = { sendVerificationOtp: (body: EmailCodeArgs) => Promise<Answer> };
type SignIn = {
  emailOtp: (body: EmailSignInArgs) => Promise<Answer>;
  email: (body: PasswordArgs) => Promise<Answer>;
};
type TwoFactor = {
  verifyTotp: (body: TwoStepArgs) => Promise<Answer>;
  verifyBackupCode: (body: TwoStepArgs) => Promise<Answer>;
};

/** The parts of Better Auth's client signing in by code or password uses (decision 1034). */
export type SignInAuth = {
  emailOtp: EmailOtp;
  signIn: SignIn;
  twoFactor: TwoFactor;
  $fetch: (path: string, options: FetchArgs) => Promise<Answer>;
};

/** A refusal in the reader's words, or null when the call went through. */
export type Outcome = { problem: string | null; needsTwoStep?: boolean };

async function attempt(
  call: () => Promise<Answer>,
  messages: AuthMessages,
): Promise<Outcome & { data?: unknown }> {
  try {
    const { data, error } = await call();

    return { data, problem: error ? authFailureMessage(error, messages) : null };
  } catch {
    return { problem: messages.unreachable };
  }
}

/** Mela's ways in, bound to Better Auth's client and the words it refuses in. */
export function signInCalls(auth: SignInAuth, messages: AuthMessages) {
  return {
    /** Asks for a code to the address or the mobile; the same answer whether it has an account. */
    sendCode: (contact: CodeContact) =>
      attempt(
        () =>
          'email' in contact
            ? auth.emailOtp.sendVerificationOtp({ email: contact.email, type: 'sign-in' })
            : auth.$fetch('/phone-number/send-otp', {
                method: 'POST',
                body: { phoneNumber: contact.phone, country: contact.country },
              }),
        messages,
      ),
    /** Signs in, or up, with the code; a team's account or one with two-step is refused. */
    signInWithCode: (contact: CodeContact, code: string) =>
      attempt(
        () =>
          'email' in contact
            ? auth.signIn.emailOtp({ email: contact.email, otp: code })
            : auth.$fetch('/phone-number/verify', {
                method: 'POST',
                body: { phoneNumber: contact.phone, country: contact.country, code },
              }),
        messages,
      ),
    /** The password, then two-step's code for an account that has it on. */
    signInWithPassword: async (email: string, password: string): Promise<Outcome> => {
      const { data, problem } = await attempt(
        () => auth.signIn.email({ email, password }),
        messages,
      );
      const needsTwoStep =
        typeof data === 'object' &&
        data !== null &&
        'twoFactorRedirect' in data &&
        data.twoFactorRedirect === true;

      return { problem, needsTwoStep: problem === null && needsTwoStep };
    },
    /** An authenticator's six digits, or else a backup code. */
    verifyTwoStep: (code: string) =>
      attempt(
        () =>
          /^\d{6}$/.test(code)
            ? auth.twoFactor.verifyTotp({ code })
            : auth.twoFactor.verifyBackupCode({ code }),
        messages,
      ),
  };
}

export type SignInCalls = ReturnType<typeof signInCalls>;
