import {
  AUTH_BASE_PATH,
  runAuthCallFor as forData,
  runAuthCallWith,
  type AuthFailure,
  type AuthMessages,
  type AuthResult,
} from '@mela/contracts';
import { organizationClient, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

import en from '../../../messages/en/core.json';

export const authClient = createAuthClient({
  // Empty, so Better Auth uses this app's own origin and Next proxies `/v1` to the API.
  baseURL: process.env.NEXT_PUBLIC_API_URL || undefined,
  basePath: AUTH_BASE_PATH,
  // Through the proxy the API is same-origin and the cookie first-party. Kept for clarity.
  fetchOptions: { credentials: 'include' },
  // The sign-in form reads `twoFactorRedirect` itself, because it knows where to go next.
  plugins: [organizationClient(), twoFactorClient()],
});

/** Better Auth's refusals in English, for the callers not yet in the account's language (442). */
const MESSAGES: AuthMessages = en.auth.errors;

/** Runs a Better Auth call and returns its data, or what to tell the person. */
export function runAuthCallFor<Data>(
  call: () => Promise<{ data: Data | null; error: AuthFailure | null }>,
): Promise<AuthResult<Data>> {
  return forData(call, MESSAGES);
}

/** For calls whose answer doesn't matter: null if it worked. */
export function runAuthCall(
  call: () => Promise<{ error: AuthFailure | null }>,
): Promise<string | null> {
  return runAuthCallWith(call, MESSAGES);
}

export type { AuthResult };
