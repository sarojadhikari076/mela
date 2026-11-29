import type { AuthFailure, SignInLink, SmsCountry } from '@mela/contracts';

import { authClient } from './auth-client';

/** Where a sign-in code goes: an email address, or a mobile in a country Mela texts. */
export type CodeContact =
  { kind: 'email'; email: string } | { kind: 'phone'; phone: string; country: SmsCountry };

type Answer = { error: AuthFailure | null };

/** A code's answer, with the account's name: empty for one the code has just made. */
export type SignedIn = Answer & { name: string };

type FetchAnswer = { data?: unknown; error: { status: number; code?: string } | null };

/** The account's name in a sign-in's answer, read loosely, since `$fetch` types none. */
function nameIn(data: unknown): string {
  const user = (data as { user?: { name?: unknown } } | null | undefined)?.user;

  return typeof user?.name === 'string' ? user.name : '';
}

/** Better Auth's `$fetch` answers a failure's code under `error`, as the plugins' own calls do. */
const answerOf = ({ data, error }: FetchAnswer): SignedIn => ({
  error: error && { status: error.status, code: error.code },
  name: nameIn(data),
});

/**
 * A code to the address or the mobile, the same answer whether it has an account or not (ADR
 * 0015). A new one makes the account when the code comes back. An emailed code carries a link to
 * this app's sign-in, which signs in at a press.
 */
export async function sendSignInCode(contact: CodeContact): Promise<Answer> {
  if (contact.kind === 'email') {
    return authClient.emailOtp.sendVerificationOtp({ email: contact.email, type: 'sign-in' });
  }

  return answerOf(
    await authClient.$fetch('/phone-number/send-otp', {
      method: 'POST',
      body: { phoneNumber: contact.phone, country: contact.country },
    }),
  );
}

/** Signs in, or up, with the code: the one way in, beside Google and Apple (ADR 0015). */
export async function signInWithCode(contact: CodeContact, code: string): Promise<SignedIn> {
  if (contact.kind === 'email') {
    const { data, error } = await authClient.signIn.emailOtp({ email: contact.email, otp: code });

    return { error, name: nameIn(data) };
  }

  return answerOf(
    await authClient.$fetch('/phone-number/verify', {
      method: 'POST',
      body: { phoneNumber: contact.phone, country: contact.country, code },
    }),
  );
}

/** The emailed link's address and code, signed in with as if typed. */
export function signInWithLink({ email, code }: SignInLink): Promise<SignedIn> {
  return signInWithCode({ kind: 'email', email }, code);
}
