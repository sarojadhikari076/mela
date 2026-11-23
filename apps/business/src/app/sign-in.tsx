import { useLocalSearchParams, useRouter } from 'expo-router';

import { signIn } from '../features/auth/sign-in';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { auth } from '../shared/session';
import { useAuthMessages } from '../shared/use-auth-messages';

export default function SignInRoute() {
  const router = useRouter();
  const messages = useAuthMessages();
  // The address an invitation is for, when it sent someone here to sign in as them (994).
  const { email } = useLocalSearchParams<{ email?: string }>();

  return (
    <SignInScreen
      initialEmail={email}
      onForgotPassword={(email) => {
        router.push({ pathname: '/forgot-password', params: { email } });
      }}
      onSignIn={(fields) => signIn(auth, fields, messages)}
      onSignUp={() => {
        router.push('/sign-up');
      }}
    />
  );
}
