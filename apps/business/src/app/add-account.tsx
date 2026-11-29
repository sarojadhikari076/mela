import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { useTranslations } from 'use-intl';

import { useAddAccount } from '../features/auth/add-account';
import { signInCalls } from '../features/auth/sign-in';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { auth } from '../shared/session';
import { useAuthMessages } from '../shared/use-auth-messages';

/**
 * Signing in another account beside the one in use (decision 991). Outside the signed-in routes,
 * because the phone is signed in the moment the code is, and this screen has to stay open until
 * the answers of the account it replaced are cleared; home and the rest come back with whichever
 * account ends up in use.
 */
export default function AddAccountRoute() {
  const t = useTranslations('addAccount');
  const router = useRouter();
  const messages = useAuthMessages();
  const calls = useMemo(() => signInCalls(auth, messages), [messages]);
  const adding = useAddAccount();
  // The address an invitation is for, when it sent someone here to add it (994).
  const { email } = useLocalSearchParams<{ email?: string }>();

  useEffect(() => {
    if (adding.next === 'home') {
      router.dismissTo('/');
    }
  }, [adding.next, router]);

  return (
    <SignInScreen
      calls={calls}
      heading={t('heading')}
      initialEmail={email}
      lead={t('lead')}
      onCancel={() => {
        router.back();
      }}
      onSignedIn={() => void adding.signedIn()}
    />
  );
}
