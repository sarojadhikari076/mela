import { AUTH_BASE_PATH } from '@ticketpulse/contracts';
import { organizationClient, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  basePath: AUTH_BASE_PATH,
  // The API is on another origin, and the session cookie has to travel with each call.
  fetchOptions: { credentials: 'include' },
  // The sign-in form reads `twoFactorRedirect` itself, because it knows where to go next.
  plugins: [organizationClient(), twoFactorClient()],
});

const UNREACHABLE = "We couldn't reach the server. Check your connection and try again.";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email or password isn't right. Check them and try again.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    'An account with this email already exists. Sign in instead.',
  USER_ALREADY_EXISTS: 'An account with this email already exists. Sign in instead.',
  INVALID_PASSWORD: "That password isn't right.",
  INVALID_CODE: "That code isn't right. Codes change every 30 seconds, so try the newest one.",
  INVALID_BACKUP_CODE: "That backup code isn't right, or it's been used.",
  ACCOUNT_TEMPORARILY_LOCKED:
    'Too many wrong codes, so this account is locked for 15 minutes. Then try again.',
  INVALID_TWO_FACTOR_COOKIE: 'Your sign-in timed out. Sign in again.',
  TOTP_ALREADY_ENABLED: 'Two-step verification is already on.',
  SOCIAL_ACCOUNT_ALREADY_LINKED: 'That account is already connected to someone else.',
  INVALID_TOKEN: 'This link has expired or been used. Ask for a new one, and use the newest email.',
  PASSWORD_TOO_SHORT: 'Use at least 12 characters.',
  PASSWORD_UNCHANGED: 'Choose a password you’re not using now.',
  VALIDATION_FAILED: 'Check the form and try again.',
  FAILED_TO_UNLINK_LAST_ACCOUNT: "This is your only way to sign in, so it can't be removed.",
};

type AuthFailure = { code?: string; status: number };

function failureMessage(error: AuthFailure): string {
  if (error.status === 429) {
    return 'Too many attempts. Wait a minute, then try again.';
  }

  return (error.code && MESSAGES[error.code]) ?? UNREACHABLE;
}

export type AuthResult<Data> = { ok: true; data: Data } | { ok: false; message: string };

/**
 * Runs a Better Auth call and returns its data, or what to tell the person.
 * The client returns API failures, but it throws when the network fails.
 */
export async function runAuthCallFor<Data>(
  call: () => Promise<{ data: Data | null; error: AuthFailure | null }>,
): Promise<AuthResult<Data>> {
  try {
    const { data, error } = await call();

    if (error || data === null) {
      return { ok: false, message: error ? failureMessage(error) : UNREACHABLE };
    }

    return { ok: true, data };
  } catch {
    return { ok: false, message: UNREACHABLE };
  }
}

/** For calls whose answer doesn't matter: null if it worked. */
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
