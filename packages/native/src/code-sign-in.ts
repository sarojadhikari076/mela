import { authFailureMessage, type AuthFailure, type AuthMessages } from '@mela/contracts';

import type { CodeContact, CodeOutcome } from './contact-code';

/** What Better Auth's client answers: a refusal, or none. */
export type AuthAnswer = { data?: unknown; error: AuthFailure | null };

type EmailCodeArgs = { email: string; type: 'sign-in' };
type EmailSignInArgs = { email: string; otp: string };
type FetchArgs = { method: 'POST'; body: Record<string, string> };

/** The parts of Better Auth's client signing in by a code uses, so tests can stand in for it. */
export type CodeSignInAuth = {
  emailOtp: { sendVerificationOtp: (body: EmailCodeArgs) => Promise<AuthAnswer> };
  signIn: { emailOtp: (body: EmailSignInArgs) => Promise<AuthAnswer> };
  $fetch: (path: string, options: FetchArgs) => Promise<AuthAnswer>;
};

/** Runs one of Better Auth's calls, its refusal in the reader's words, or "can't reach Mela". */
export async function attemptAuth(
  call: () => Promise<AuthAnswer>,
  messages: AuthMessages,
): Promise<CodeOutcome> {
  try {
    const { error } = await call();

    return { problem: error ? authFailureMessage(error, messages) : null };
  } catch {
    return { problem: messages.unreachable };
  }
}

/**
 * The one way into both apps (ADR 0015), bound to Better Auth's client and the words it refuses
 * in: a code emailed or texted, which signs anyone in and makes the account of anyone new. Nobody
 * has a password; two-step, where a role needs it, is a second call on the session this makes.
 */
export function codeSignInCalls(auth: CodeSignInAuth, messages: AuthMessages) {
  return {
    /** Asks for a code to the address or the mobile; the same answer whether it has an account. */
    sendCode: (contact: CodeContact) =>
      attemptAuth(
        () =>
          'email' in contact
            ? auth.emailOtp.sendVerificationOtp({ email: contact.email, type: 'sign-in' })
            : auth.$fetch('/phone-number/send-otp', {
                method: 'POST',
                body: { phoneNumber: contact.phone, country: contact.country },
              }),
        messages,
      ),
    /** Signs in, or up, with the code. */
    signInWithCode: (contact: CodeContact, code: string) =>
      attemptAuth(
        () =>
          'email' in contact
            ? auth.signIn.emailOtp({ email: contact.email, otp: code })
            : auth.$fetch('/phone-number/verify', {
                method: 'POST',
                body: { phoneNumber: contact.phone, country: contact.country, code },
              }),
        messages,
      ),
  };
}

export type CodeSignInCalls = ReturnType<typeof codeSignInCalls>;
