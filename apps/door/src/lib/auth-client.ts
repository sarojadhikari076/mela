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

/** Runs a Better Auth call and returns what to tell the person, or null if it worked. */
export function runAuthCall(
  call: () => Promise<{ error: AuthFailure | null }>,
  messages: AuthMessages,
): Promise<string | null> {
  return runAuthCallWith(call, messages);
}

/** Signs in with a password. `needsCode` means the account has 2FA, and there's no session yet. */
export async function signInWithPassword(
  email: string,
  password: string,
  messages: AuthMessages,
): Promise<{ problem: string | null; needsCode: boolean }> {
  try {
    const { data, error } = await authClient.signIn.email({ email, password });

    if (error) {
      return { problem: authFailureMessage(error, messages), needsCode: false };
    }

    return {
      problem: null,
      needsCode: 'twoFactorRedirect' in data && data.twoFactorRedirect === true,
    };
  } catch {
    return { problem: messages.unreachable, needsCode: false };
  }
}
