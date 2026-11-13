'use client';

import { Button, Separator, Spinner } from '@heroui/react';
import type { SignInMethods, SocialProvider } from '@mela/contracts';
import { Problem } from '@mela/ui';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { nextQuery } from '../lib/auth-params';
import { authClient } from '../lib/browser/auth-client';
import { useAuthCalls } from '../lib/browser/use-auth-calls';

/** Google's mark in its own colours, which its guidelines ask for. */
export function GoogleMark() {
  return (
    <svg aria-hidden className="size-4" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z"
      />
    </svg>
  );
}

/** Apple's mark takes the button's text colour, as its guidelines allow. */
export function AppleMark() {
  return (
    <svg aria-hidden className="size-4" fill="currentColor" viewBox="0 0 24 24">
      <path d="M16.4 12.7c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1ZM13.9 5.1c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5Z" />
    </svg>
  );
}

export const PROVIDER_LABELS: Record<SocialProvider, string> = { google: 'Google', apple: 'Apple' };

const MARKS: Record<SocialProvider, () => React.JSX.Element> = {
  google: GoogleMark,
  apple: AppleMark,
};

export type SocialSignInProps = {
  methods: SignInMethods;
  next: Route;
  /** What the buttons say: "Continue with Google", or "Sign up with Google" on the sign-up page. */
  action?: 'continue' | 'signUp';
  /** Where a refusal comes back to: the add-account page uses its own, since sign-in would send a signed-in person home. */
  errorPath?: '/sign-in' | '/add-account';
};

/**
 * Sends the browser to the provider, through the API. It comes back to `next` signed in, or to
 * the sign-in page with `?error=`. Both are absolute, because the API is on another origin.
 */
export function SocialSignIn({
  methods,
  next,
  action = 'continue',
  errorPath = '/sign-in',
}: SocialSignInProps) {
  const t = useTranslations('auth.social');
  const { runAuthCall } = useAuthCalls();
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const providers = (['google', 'apple'] as const).filter((provider) => methods[provider]);

  if (providers.length === 0) {
    return null;
  }

  async function signIn(provider: SocialProvider) {
    setError(null);
    setPending(provider);

    const { origin } = window.location;
    const back = nextQuery(next);
    const failure = await runAuthCall(() =>
      authClient.signIn.social({
        provider,
        callbackURL: `${origin}${next}`,
        errorCallbackURL: `${origin}${errorPath}${back}`,
      }),
    );

    // On success the browser is already leaving, so the button stays busy.
    if (failure) {
      setError(failure);
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Problem message={error} />}
      <div className="flex flex-col gap-2">
        {providers.map((provider) => {
          const Mark = MARKS[provider];

          return (
            <Button
              key={provider}
              fullWidth
              isDisabled={pending !== null && pending !== provider}
              isPending={pending === provider}
              variant="secondary"
              onPress={() => void signIn(provider)}
            >
              {({ isPending }) => (
                <>
                  {isPending ? <Spinner color="current" size="sm" /> : <Mark />}
                  {t(action === 'signUp' ? 'signUpWith' : 'continueWith', {
                    provider: PROVIDER_LABELS[provider],
                  })}
                </>
              )}
            </Button>
          );
        })}
      </div>
      <div className="flex items-center gap-3 text-xs text-muted">
        <Separator className="flex-1" />
        {t('orEmail')}
        <Separator className="flex-1" />
      </div>
    </div>
  );
}
