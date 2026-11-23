'use client';

import { Person, PersonFill } from '@gravity-ui/icons';
import { useBrowserValue } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { usePathname } from '../i18n/navigation';
import { hasSignedInHint } from '../lib/buyer-auth';

import { AppLink } from './app-link';

const signedIn = () => hasSignedInHint(document.cookie);

/**
 * Sign in, or the buyer's account once signed in (decision 1046), as an icon beside the menu. The
 * header is the same cached page for everyone, so which it is comes from the hint cookie the API
 * sets with the session, read in the browser, with no call to the API on any page.
 */
export function AccountLink() {
  const t = useTranslations('account.header');
  // The header outlives navigation, so it reads the hint again on each page: signing in or out
  // moves to another one, and the icon follows without a reload.
  usePathname();
  const isSignedIn = useBrowserValue(signedIn, false);
  const Icon = isSignedIn ? PersonFill : Person;
  const label = isSignedIn ? t('account') : t('signIn');

  return (
    <AppLink
      aria-label={label}
      className="inline-flex size-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-focus"
      href={isSignedIn ? '/account' : '/sign-in'}
      title={label}
    >
      <Icon aria-hidden className="size-5" />
    </AppLink>
  );
}
