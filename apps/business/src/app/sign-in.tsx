import { useRouter } from 'expo-router';

import { signIn } from '../features/auth/sign-in';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { useAuthMessages } from '../features/auth/use-auth-messages';
import { auth } from '../shared/session';

export default function SignInRoute() {
  const router = useRouter();
  const messages = useAuthMessages();

  return (
    <SignInScreen
      onForgotPassword={(email) => {
        router.push({ pathname: '/forgot-password', params: { email } });
      }}
      onSignIn={(fields) => signIn(auth, fields, messages)}
    />
  );
}
