import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslations } from 'use-intl';

import { signInCalls } from '../features/auth/sign-in';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { auth } from '../shared/session';
import { useAuthMessages } from '../shared/use-auth-messages';

export default function SignInRoute() {
  const t = useTranslations('signUp');
  const router = useRouter();
  const messages = useAuthMessages();
  const calls = useMemo(() => signInCalls(auth, messages), [messages]);
  // The address an invitation is for, when it sent someone here to sign in as them (994).
  const { email } = useLocalSearchParams<{ email?: string }>();

  return (
    <SignInScreen
      calls={calls}
      initialEmail={email}
      onSwitch={{
        label: t('createAccount'),
        press: () => {
          router.push('/sign-up');
        },
      }}
    />
  );
}
