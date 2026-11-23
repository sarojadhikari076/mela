import type { AuthMessages } from '@mela/contracts';
import { useMemo } from 'react';
import { useTranslations } from 'use-intl';

/** Better Auth's refusals, and Mela's own (decision 1034), in the reader's language. */
export function useAuthMessages(): AuthMessages {
  const t = useTranslations('signIn');

  return useMemo(
    () => ({
      byCode: {
        INVALID_OTP: t('wrongCode'),
        OTP_EXPIRED: t('expiredCode'),
        OTP_NOT_FOUND: t('expiredCode'),
        TOO_MANY_ATTEMPTS: t('tooMany'),
        SIGN_IN_WITH_PASSWORD: t('usePassword'),
        VALIDATION_FAILED: t('notTextable'),
        INVALID_EMAIL_OR_PASSWORD: t('wrongPassword'),
        EMAIL_NOT_VERIFIED: t('notConfirmed'),
        ACCOUNT_DISABLED: t('disabled'),
        INVALID_CODE: t('wrongTwoStep'),
        INVALID_BACKUP_CODE: t('wrongTwoStep'),
      },
      unreachable: t('unreachable'),
      tooManyAttempts: t('tooFast'),
    }),
    [t],
  );
}
