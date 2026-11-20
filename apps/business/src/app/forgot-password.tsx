import { useLocalSearchParams, useRouter } from 'expo-router';

import { ForgotPasswordScreen } from '../features/auth/forgot-password-screen';
import { requestPasswordReset } from '../features/auth/password-reset';
import { useAuthMessages } from '../features/auth/use-auth-messages';
import { auth, useCurrentSession } from '../shared/session';

/** Asking for a reset link, from sign-in or from adding another account (decision 992). */
export default function ForgotPasswordRoute() {
  const router = useRouter();
  const messages = useAuthMessages();
  const { isSignedIn } = useCurrentSession();
  const { email } = useLocalSearchParams<{ email?: string }>();

  return (
    <ForgotPasswordScreen
      initialEmail={email ?? ''}
      onBackToSignIn={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace(isSignedIn ? '/' : '/sign-in');
        }
      }}
      onSend={(address) => requestPasswordReset(auth, address, messages)}
    />
  );
}
