import type { AuthMessages } from '@mela/contracts';
import { useMemo } from 'react';
import { useTranslations } from 'use-intl';

/** Better Auth's refusals of a code, and Mela's own (decision 1034), in the reader's language. */
export function useAuthMessages(): AuthMessages {
  const t = useTranslations('signIn');

  return useMemo(
    () => ({
      byCode: {
        INVALID_OTP: t('wrongCode'),
        OTP_EXPIRED: t('expiredCode'),
        OTP_NOT_FOUND: t('expiredCode'),
        TOO_MANY_ATTEMPTS: t('tooMany'),
        VALIDATION_FAILED: t('notTextable'),
        ACCOUNT_DISABLED: t('disabled'),
      },
      unreachable: t('unreachable'),
      tooManyAttempts: t('tooFast'),
    }),
    [t],
  );
}
