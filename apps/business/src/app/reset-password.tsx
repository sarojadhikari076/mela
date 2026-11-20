import { useLinkingURL } from 'expo-linking';
import { useRouter } from 'expo-router';

import { resetPassword } from '../features/auth/password-reset';
import { ResetPasswordScreen } from '../features/auth/reset-password-screen';
import { useAuthMessages } from '../features/auth/use-auth-messages';
import { linkFragment } from '../lib/link';
import { auth, refreshSession, useCurrentSession } from '../shared/session';

/**
 * The email's link, at the dashboard's own path (decision 992). The token is in the link's
 * fragment, so it never reaches a query string or a server; Expo Router drops a native link's
 * fragment, so it's read from the link itself. Open whoever is signed in: the link may be for
 * another account than the one in use.
 */
export default function ResetPasswordRoute() {
  const router = useRouter();
  const messages = useAuthMessages();
  const { isSignedIn } = useCurrentSession();
  const token = linkFragment(useLinkingURL());

  return (
    <ResetPasswordScreen
      onDone={() => {
        refreshSession();
        router.replace(isSignedIn ? '/' : '/sign-in');
      }}
      onNewLink={() => {
        router.replace('/forgot-password');
      }}
      onReset={(fields) => resetPassword(auth, fields, messages)}
      token={token}
    />
  );
}
