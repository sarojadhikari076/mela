import { AUTH_BASE_PATH } from '@ticketpulse/contracts';
import { twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  basePath: AUTH_BASE_PATH,
  fetchOptions: { credentials: 'include' },
  plugins: [twoFactorClient()],
});

const UNREACHABLE = "We couldn't reach the server. Check your signal and try again.";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email or password isn't right. Check them and try again.",
  INVALID_CODE: "That code isn't right. Try the newest one in your app.",
  ACCOUNT_TEMPORARILY_LOCKED: 'Too many wrong codes. Wait 15 minutes, then try again.',
  INVALID_TWO_FACTOR_COOKIE: 'That took too long. Sign in again.',
};

type AuthFailure = { code?: string; status: number };

function failureMessage(error: AuthFailure): string {
  if (error.status === 429) {
    return 'Too many attempts. Wait a minute, then try again.';
  }

  return (error.code && MESSAGES[error.code]) ?? UNREACHABLE;
}

/** Runs a Better Auth call and returns what to tell the person, or null if it worked. */
export async function runAuthCall(
  call: () => Promise<{ error: AuthFailure | null }>,
): Promise<string | null> {
  try {
    const { error } = await call();

    return error ? failureMessage(error) : null;
  } catch {
    return UNREACHABLE;
  }
}

/** Signs in with a password. `needsCode` means the account has 2FA, and there's no session yet. */
export async function signInWithPassword(
  email: string,
  password: string,
): Promise<{ problem: string | null; needsCode: boolean }> {
  try {
    const { data, error } = await authClient.signIn.email({ email, password });

    if (error) {
      return { problem: failureMessage(error), needsCode: false };
    }

    return {
      problem: null,
      needsCode: 'twoFactorRedirect' in data && data.twoFactorRedirect === true,
    };
  } catch {
    return { problem: UNREACHABLE, needsCode: false };
  }
}
