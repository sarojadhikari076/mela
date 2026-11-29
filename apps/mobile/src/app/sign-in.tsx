import { codeSignInCalls } from '@mela/native/code-sign-in';
import { useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useMemo } from 'react';

import { SignInScreen } from '../features/sign-in/sign-in-screen';
import { WEB_URL } from '../lib/config';
import { auth } from '../shared/session';
import { useAuthMessages } from '../shared/use-auth-messages';

/** Signing in, as a sheet over whatever was open; signed in, it closes on it. */
export default function SignInRoute() {
  const router = useRouter();
  const messages = useAuthMessages();
  const calls = useMemo(() => codeSignInCalls(auth, messages), [messages]);

  return (
    <SignInScreen
      calls={calls}
      onCancel={() => {
        router.back();
      }}
      onRead={(page) => {
        void openBrowserAsync(`${WEB_URL}/${page}`);
      }}
      onSignedIn={() => {
        router.back();
      }}
    />
  );
}
