'use client';

import { authFailureMessage, type AuthFailure, type SignInInput } from '@mela/contracts';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';

import { nextQuery } from '../../lib/auth-params';
import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';

/** What a password sign-in came to, once it has moved on where it could. */
export type SignInOutcome =
  { kind: 'done' } | { kind: 'unconfirmed' } | { kind: 'failed'; message: string };

type PasswordSignInArgs = {
  next: Route;
  /** Signing in another account beside the one already signed in (decision 615). */
  adding: boolean;
};

/**
 * Signs in with an email and password and goes where that leads: the next page, the two-step
 * code, or, for an address not yet confirmed, back to the caller to ask for the emailed code
 * (decision 761). Sign-up uses it too, once the code is in, because confirming never signs in.
 */
export function usePasswordSignIn({ next, adding }: PasswordSignInArgs) {
  const { messages } = useAuthCalls();
  const router = useRouter();

  return async (values: SignInInput): Promise<SignInOutcome> => {
    try {
      const { data, error } = await authClient.signIn.email(values);
      // Better Auth types the refusal per route; every one has this shape.
      const failure: AuthFailure | null = error;

      if (failure?.code === 'EMAIL_NOT_VERIFIED') {
        return { kind: 'unconfirmed' };
      }

      if (failure !== null) {
        return { kind: 'failed', message: authFailureMessage(failure, messages) };
      }

      // The password was right, and the account has 2FA, so there's no session until the code.
      if (data !== null && 'twoFactorRedirect' in data && data.twoFactorRedirect === true) {
        router.push(`${adding ? '/add-account' : '/sign-in'}/verify${nextQuery(next)}` as Route);
      } else if (adding) {
        // Everything drawn so far, and every cached answer, was the other account's.
        window.location.assign(next);
      } else {
        router.replace(next);
        router.refresh();
      }

      return { kind: 'done' };
    } catch {
      return { kind: 'failed', message: messages.unreachable };
    }
  };
}
