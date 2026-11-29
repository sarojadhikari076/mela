import type { AuthMessages } from '@mela/contracts';
import { useMemo } from 'react';
import { useTranslations } from 'use-intl';

/** Better Auth's refusals in the account's language, worded for a gate, where signal is the usual trouble. */
export function useAuthMessages(): AuthMessages {
  const t = useTranslations('auth');

  return useMemo(
    () => ({
      byCode: {
        INVALID_OTP: t('byCode.INVALID_OTP'),
        OTP_EXPIRED: t('byCode.OTP_EXPIRED'),
        OTP_NOT_FOUND: t('byCode.OTP_NOT_FOUND'),
        TOO_MANY_ATTEMPTS: t('byCode.TOO_MANY_ATTEMPTS'),
        ACCOUNT_DISABLED: t('byCode.ACCOUNT_DISABLED'),
      },
      unreachable: t('unreachable'),
      tooManyAttempts: t('tooManyAttempts'),
    }),
    [t],
  );
}
