import { authFailureMessage, type AuthFailure } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { Stack, useRouter } from 'expo-router';
import { Share } from 'react-native';
import { useTranslations } from 'use-intl';

import { TwoStepScreen } from '../features/security/two-step-screen';
import { hasRoleNeedingTwoStep } from '../lib/two-step';
import { auth, ME_QUERY, useCurrentSession } from '../shared/session';
import { useAuthMessages } from '../shared/use-auth-messages';

/**
 * Settings › Security › Two-step verification (decision 1017): Better Auth's two-factor plugin, as
 * the dashboard calls it, and the account read again once it changes, so the warning that a role
 * needs it goes as it's turned on.
 */
export default function TwoStepRoute() {
  const t = useTranslations('security.twoFactor');
  const words = useTranslations('securityApp');
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const messages = useAuthMessages();
  const { user } = useCurrentSession();

  if (user === null) {
    return null;
  }

  const failed = (error: AuthFailure) => authFailureMessage(error, messages);
  const reread = () => queryClient.invalidateQueries({ queryKey: ME_QUERY });

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <TwoStepScreen
        isEnabled={user.twoFactor.enabled}
        isRequired={hasRoleNeedingTwoStep(user)}
        onDisable={async () => {
          const { error } = await auth.twoFactor.disable({});

          if (error) {
            return failed(error);
          }

          await reread();
          toast.show({ variant: 'success', label: t('turnedOff') });

          return null;
        }}
        onDone={() => {
          router.back();
        }}
        onEnable={async () => {
          const { data, error } = await auth.twoFactor.enable({});

          if (error) {
            return { problem: failed(error) };
          }

          // Mela turns on the authenticator's codes alone, never codes by email (decision 1017).
          return data.method === 'totp'
            ? { value: { totpURI: data.totpURI, backupCodes: data.backupCodes } }
            : { problem: t('needsApp') };
        }}
        onNewCodes={async () => {
          const { data, error } = await auth.twoFactor.generateBackupCodes({});

          return error ? { problem: failed(error) } : { value: data.backupCodes };
        }}
        onOpenAuthenticator={(totpURI) => {
          void openURL(totpURI).catch(() => {
            toast.show({ variant: 'warning', label: t('needsApp') });
          });
        }}
        onShareCodes={(codes) => {
          void Share.share({ title: words('codesShareTitle'), message: codes.join('\n') });
        }}
        onVerify={async (code) => {
          const { error } = await auth.twoFactor.verifyTotp({ code });

          if (error) {
            return failed(error);
          }

          await reread();
          toast.show({ variant: 'success', label: t('turnedOn') });

          return null;
        }}
      />
    </>
  );
}
