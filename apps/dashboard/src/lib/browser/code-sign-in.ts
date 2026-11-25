import type { AuthFailure, SmsCountry } from '@mela/contracts';

import { authClient } from './auth-client';

/** Where a sign-in code goes: an email address, or a mobile in a country Mela texts. */
export type CodeContact =
  { kind: 'email'; email: string } | { kind: 'phone'; phone: string; country: SmsCountry };

type Answer = { error: AuthFailure | null };

type FetchAnswer = { error: { status: number; code?: string } | null };

/** Better Auth's `$fetch` answers a failure's code under `error`, as the plugins' own calls do. */
const answerOf = ({ error }: FetchAnswer): Answer => ({
  error: error && { status: error.status, code: error.code },
});

/**
 * A code to the address or the mobile, the same answer whether it has an account or not (decisions
 * 1034 and 1123). A new one makes the account when the code comes back.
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

/**
 * Signs in, or up, with the code. An account on a team, or with two-step, is refused as
 * `SIGN_IN_WITH_PASSWORD`: it signs in with its password and two-step (decision 1034).
 */
export async function signInWithCode(contact: CodeContact, code: string): Promise<Answer> {
  if (contact.kind === 'email') {
    return authClient.signIn.emailOtp({ email: contact.email, otp: code });
  }

  return answerOf(
    await authClient.$fetch('/phone-number/verify', {
      method: 'POST',
      body: { phoneNumber: contact.phone, country: contact.country, code },
    }),
  );
}
