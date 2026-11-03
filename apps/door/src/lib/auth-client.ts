import { AUTH_BASE_PATH } from '@ticketpulse/contracts';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  basePath: AUTH_BASE_PATH,
  fetchOptions: { credentials: 'include' },
});

const UNREACHABLE = "We couldn't reach the server. Check your signal and try again.";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email or password isn't right. Check them and try again.",
};

type AuthFailure = { code?: string; status: number };

/** Runs a Better Auth call and returns what to tell the person, or null if it worked. */
export async function runAuthCall(
  call: () => Promise<{ error: AuthFailure | null }>,
): Promise<string | null> {
  try {
    const { error } = await call();

    if (!error) {
      return null;
    }

    if (error.status === 429) {
      return 'Too many attempts. Wait a minute, then try again.';
    }

    return (error.code && MESSAGES[error.code]) ?? UNREACHABLE;
  } catch {
    return UNREACHABLE;
  }
}
