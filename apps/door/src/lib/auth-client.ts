import {
  AUTH_BASE_PATH,
  authFailureMessage,
  runAuthCallWith,
  type AuthFailure,
  type AuthMessages,
} from '@mela/contracts';
import { twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  // Empty, so Better Auth uses this app's own origin and Next proxies `/v1` to the API.
  baseURL: process.env.NEXT_PUBLIC_API_URL || undefined,
  basePath: AUTH_BASE_PATH,
  fetchOptions: { credentials: 'include' },
  plugins: [twoFactorClient()],
});

/** Worded for someone standing at a gate, where the usual trouble is signal rather than the server. */
const MESSAGES: AuthMessages = {
  byCode: {
    INVALID_EMAIL_OR_PASSWORD: "That email or password isn't right. Check them and try again.",
    INVALID_CODE: "That code isn't right. Try the newest one in your app.",
    ACCOUNT_TEMPORARILY_LOCKED: 'Too many wrong codes. Wait 15 minutes, then try again.',
    INVALID_TWO_FACTOR_COOKIE: 'That took too long. Sign in again.',
  },
  unreachable: "We couldn't reach the server. Check your signal and try again.",
  tooManyAttempts: 'Too many attempts. Wait a minute, then try again.',
};

/** Runs a Better Auth call and returns what to tell the person, or null if it worked. */
export function runAuthCall(
  call: () => Promise<{ error: AuthFailure | null }>,
): Promise<string | null> {
  return runAuthCallWith(call, MESSAGES);
}

/** Signs in with a password. `needsCode` means the account has 2FA, and there's no session yet. */
export async function signInWithPassword(
  email: string,
  password: string,
): Promise<{ problem: string | null; needsCode: boolean }> {
  try {
    const { data, error } = await authClient.signIn.email({ email, password });

    if (error) {
      return { problem: authFailureMessage(error, MESSAGES), needsCode: false };
    }

    return {
      problem: null,
      needsCode: 'twoFactorRedirect' in data && data.twoFactorRedirect === true,
    };
  } catch {
    return { problem: MESSAGES.unreachable, needsCode: false };
  }
}
