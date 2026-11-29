import { DEFAULT_LANGUAGE } from '@mela/contracts';
import { openURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { signInCalls } from '../features/auth/sign-in';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { WEB_URL } from '../lib/config';
import { auth } from '../shared/session';
import { useAuthMessages } from '../shared/use-auth-messages';

/**
 * A new account (decision 1022, ADR 0015): the same code that signs in makes it, so this is the
 * sign-in screen in other words and with the terms a new account agrees to. Their name comes next
 * if the account has none, then their organisation.
 */
export default function SignUpRoute() {
  const t = useTranslations('signUp');
  const router = useRouter();
  const locale = useLocale();
  const messages = useAuthMessages();
  const calls = useMemo(() => signInCalls(auth, messages), [messages]);

  return (
    <SignInScreen
      calls={calls}
      heading={t('heading')}
      lead={t('lead')}
      onOpenTerms={(page) => {
        // English at the web's plain addresses, Nepali under `/ne` (decision 440).
        void openURL(`${WEB_URL}${locale === DEFAULT_LANGUAGE ? '' : `/${locale}`}/${page}`);
      }}
      onSwitch={{
        label: t('haveAccount'),
        press: () => {
          router.replace('/sign-in');
        },
      }}
    />
  );
}
