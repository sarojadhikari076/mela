'use client';

import { Person, PersonFill } from '@gravity-ui/icons';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';

import { hasSignedInHint, SIGNED_IN_CHANGED } from '../lib/signed-in-hint';

import { AppLink } from './app-link';

const signedIn = () => hasSignedInHint(document.cookie);
const onServer = () => false;

/** Signing in or out in this tab says so on the window; another tab's shows on the next page. */
function subscribe(changed: () => void): () => void {
  window.addEventListener(SIGNED_IN_CHANGED, changed);

  return () => {
    window.removeEventListener(SIGNED_IN_CHANGED, changed);
  };
}

/**
 * Sign in, or the person's own `/me` once signed in (decision 1046, ADR 0015), as an icon beside
 * the menu. The header is the same cached page for everyone, so which it is comes from the hint
 * cookie the API sets with the session, read in the browser, with no call to the API on any page.
 */
export function AccountLink() {
  const t = useTranslations('account.header');
  const isSignedIn = useSyncExternalStore(subscribe, signedIn, onServer);
  const Icon = isSignedIn ? PersonFill : Person;
  const label = isSignedIn ? t('account') : t('signIn');

  return (
    <AppLink
      aria-label={label}
      className="inline-flex size-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-focus"
      href={isSignedIn ? '/me' : '/sign-in'}
      title={label}
    >
      <Icon aria-hidden className="size-5" />
    </AppLink>
  );
}
