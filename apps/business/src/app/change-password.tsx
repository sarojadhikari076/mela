import { runAuthCallWith } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { ChangePasswordForm } from '../features/security/change-password-form';
import { securityKey } from '../features/security/security-queries';
import { auth } from '../shared/session';
import { FormSheet } from '../shared/sheet-page';
import { useAuthMessages } from '../shared/use-auth-messages';

/**
 * Settings › Security › Change password (decision 1017): every other device is signed out, this
 * phone stays signed in, and the account is emailed to say it changed.
 */
export default function ChangePasswordRoute() {
  const t = useTranslations('security.password');
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const messages = useAuthMessages();

  return (
    <FormSheet title={t('formLabel')}>
      <ChangePasswordForm
        onSend={async (currentPassword, newPassword) => {
          const problem = await runAuthCallWith(
            () => auth.changePassword({ currentPassword, newPassword, revokeOtherSessions: true }),
            messages,
          );

          if (problem === null) {
            await queryClient.invalidateQueries({ queryKey: securityKey });
            toast.show({ variant: 'success', label: t('changed') });
            router.back();
          }

          return problem;
        }}
      />
    </FormSheet>
  );
}
