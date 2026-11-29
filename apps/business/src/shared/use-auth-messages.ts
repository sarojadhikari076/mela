import type { AuthMessages } from '@mela/contracts';
import { useMemo } from 'react';
import { useTranslations } from 'use-intl';

/** Better Auth's refusals in the reader's language, for a code and for two-step (ADR 0015). */
export function useAuthMessages(): AuthMessages {
  const t = useTranslations('auth');

  return useMemo(
    () => ({
      byCode: {
        INVALID_OTP: t('byCode.INVALID_OTP'),
        OTP_EXPIRED: t('byCode.OTP_EXPIRED'),
        OTP_NOT_FOUND: t('byCode.OTP_NOT_FOUND'),
        TOO_MANY_ATTEMPTS: t('byCode.TOO_MANY_ATTEMPTS'),
        VALIDATION_FAILED: t('byCode.VALIDATION_FAILED'),
        INVALID_CODE: t('byCode.INVALID_CODE'),
        INVALID_BACKUP_CODE: t('byCode.INVALID_BACKUP_CODE'),
        ACCOUNT_TEMPORARILY_LOCKED: t('byCode.ACCOUNT_TEMPORARILY_LOCKED'),
        ACCOUNT_DISABLED: t('byCode.ACCOUNT_DISABLED'),
      },
      unreachable: t('unreachable'),
      tooManyAttempts: t('tooManyAttempts'),
    }),
    [t],
  );
}
