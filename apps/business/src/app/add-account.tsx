import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslations } from 'use-intl';

import { useAddAccount } from '../features/auth/add-account';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { useAuthMessages } from '../features/auth/use-auth-messages';

/**
 * Signing in another account beside the one in use (decision 991). Outside the signed-in routes,
 * because two-step puts the account in use aside until the code is in, and this screen has to
 * stay open meanwhile; home and the rest come back with whichever account ends up in use.
 */
export default function AddAccountRoute() {
  const t = useTranslations('addAccount');
  const router = useRouter();
  const adding = useAddAccount(useAuthMessages());
  // The address an invitation is for, when it sent someone here to add it (994).
  const { email } = useLocalSearchParams<{ email?: string }>();

  useEffect(() => {
    if (adding.next === 'home') {
      router.dismissTo('/');
    } else if (adding.next === 'sign-in') {
      router.replace('/sign-in');
    }
  }, [adding.next, router]);

  return (
    <SignInScreen
      heading={t('heading')}
      initialEmail={email}
      lead={t('lead')}
      onCancel={() => {
        if (adding.isAwaitingCode) {
          adding.goBack();
        } else {
          router.back();
        }
      }}
      onForgotPassword={(email) => {
        router.push({ pathname: '/forgot-password', params: { email } });
      }}
      onSignIn={adding.signIn}
    />
  );
}
