import {
  AUTH_BASE_PATH,
  runAuthCallWith,
  type AuthFailure,
  type AuthMessages,
} from '@mela/contracts';
import {
  emailOTPClient,
  multiSessionClient,
  organizationClient,
  twoFactorClient,
} from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

import en from '../../../messages/en/core.json';

export const authClient = createAuthClient({
  // Empty, so Better Auth uses this app's own origin and Next proxies `/v1` to the API.
  baseURL: process.env.NEXT_PUBLIC_API_URL || undefined,
  basePath: AUTH_BASE_PATH,
  // Through the proxy the API is same-origin and the cookie first-party. Kept for clarity.
  fetchOptions: { credentials: 'include' },
  // The sign-in form reads `twoFactorRedirect` itself, because it knows where to go next.
  // `multiSessionClient` is the account switcher's: several accounts on one browser (615).
  plugins: [organizationClient(), twoFactorClient(), multiSessionClient(), emailOTPClient()],
});

/** Better Auth's refusals in English, for `runAuthCall`'s callers outside a page's language (442). */
const MESSAGES: AuthMessages = en.auth.errors;

/** For calls whose answer doesn't matter: null if it worked. */
export function runAuthCall(
  call: () => Promise<{ error: AuthFailure | null }>,
): Promise<string | null> {
  return runAuthCallWith(call, MESSAGES);
}
