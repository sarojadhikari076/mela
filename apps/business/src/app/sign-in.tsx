import { signIn } from '../features/auth/sign-in';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { useAuthMessages } from '../features/auth/use-auth-messages';
import { auth } from '../shared/session';

export default function SignInRoute() {
  const messages = useAuthMessages();

  return <SignInScreen onSignIn={(fields) => signIn(auth, fields, messages)} />;
}
