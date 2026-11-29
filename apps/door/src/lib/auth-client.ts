import {
  AUTH_BASE_PATH,
  runAuthCallWith,
  type AuthFailure,
  type AuthMessages,
} from '@mela/contracts';
import { emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  // Empty, so Better Auth uses this app's own origin and Next proxies `/v1` to the API.
  baseURL: process.env.NEXT_PUBLIC_API_URL || undefined,
  basePath: AUTH_BASE_PATH,
  fetchOptions: { credentials: 'include' },
  plugins: [emailOTPClient()],
});

/** Runs a Better Auth call and returns what to tell the person, or null if it worked. */
function runAuthCall(
  call: () => Promise<{ error: AuthFailure | null }>,
  messages: AuthMessages,
): Promise<string | null> {
  return runAuthCallWith(call, messages);
}

/**
 * Asks for a code to sign in with, emailed to the address (ADR 0015). The answer is the same
 * whether the address has an account, so it tells no one which emails exist.
 */
export function sendSignInCode(email: string, messages: AuthMessages): Promise<string | null> {
  return runAuthCall(
    () => authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' }),
    messages,
  );
}

/** Signs in with the emailed code. Door staff need nothing more: scanning asks for no two-step. */
export function signInWithCode(
  email: string,
  otp: string,
  messages: AuthMessages,
): Promise<string | null> {
  return runAuthCall(() => authClient.signIn.emailOtp({ email, otp }), messages);
}
