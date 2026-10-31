import { AUTH_BASE_PATH } from '@ticketpulse/contracts';
import { organizationClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  basePath: AUTH_BASE_PATH,
  // The API is on another origin, and the session cookie has to travel with each call.
  fetchOptions: { credentials: 'include' },
  plugins: [organizationClient()],
});

const UNREACHABLE = "We couldn't reach the server. Check your connection and try again.";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email or password isn't right. Check them and try again.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    'An account with this email already exists. Sign in instead.',
  USER_ALREADY_EXISTS: 'An account with this email already exists. Sign in instead.',
};

type AuthFailure = { code?: string; status: number };

function failureMessage(error: AuthFailure): string {
  if (error.status === 429) {
    return 'Too many attempts. Wait a minute, then try again.';
  }

  return (error.code && MESSAGES[error.code]) ?? UNREACHABLE;
}

/**
 * Runs a Better Auth call and returns what to tell the person, or null if it worked.
 * The client returns API failures, but it throws when the network fails.
 */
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
