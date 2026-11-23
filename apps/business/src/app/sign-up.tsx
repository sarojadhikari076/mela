import { DEFAULT_LANGUAGE, runAuthCallWith } from '@mela/contracts';
import { openURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useLocale } from 'use-intl';

import { signIn } from '../features/auth/sign-in';
import { SignUpScreen } from '../features/auth/sign-up-screen';
import { WEB_URL } from '../lib/config';
import { auth } from '../shared/session';
import { useAuthMessages } from '../shared/use-auth-messages';

/**
 * A new account (decision 1022): made by Better Auth, its address confirmed by the emailed code,
 * then signed in with the same password, where the app's home offers to set up an organisation.
 */
export default function SignUpRoute() {
  const router = useRouter();
  const locale = useLocale();
  const messages = useAuthMessages();

  return (
    <SignUpScreen
      onOpenTerms={(page) => {
        // English at the web's plain addresses, Nepali under `/ne` (decision 440).
        void openURL(`${WEB_URL}${locale === DEFAULT_LANGUAGE ? '' : `/${locale}`}/${page}`);
      }}
      onResend={(email) =>
        runAuthCallWith(
          () => auth.emailOtp.sendVerificationOtp({ email, type: 'email-verification' }),
          messages,
        )
      }
      onSignIn={() => {
        router.replace('/sign-in');
      }}
      onSignUp={(values) => runAuthCallWith(() => auth.signUp.email(values), messages)}
      onVerify={async ({ email, password }, otp) => {
        const problem = await runAuthCallWith(
          () => auth.emailOtp.verifyEmail({ email, otp }),
          messages,
        );

        if (problem !== null) {
          return problem;
        }

        // A new account has no two-step yet, so the password alone signs it in.
        return (await signIn(auth, { email, password }, messages)).problem;
      }}
    />
  );
}
