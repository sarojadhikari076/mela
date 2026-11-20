import type { AuthMessages } from '@mela/contracts';
import { useMemo } from 'react';
import { useTranslations } from 'use-intl';

/** Better Auth's refusals in the reader's language, as the door app words them. */
export function useAuthMessages(): AuthMessages {
  const t = useTranslations('auth');

  return useMemo(
    () => ({
      byCode: {
        INVALID_EMAIL_OR_PASSWORD: t('byCode.INVALID_EMAIL_OR_PASSWORD'),
        INVALID_CODE: t('byCode.INVALID_CODE'),
        INVALID_BACKUP_CODE: t('byCode.INVALID_BACKUP_CODE'),
        ACCOUNT_TEMPORARILY_LOCKED: t('byCode.ACCOUNT_TEMPORARILY_LOCKED'),
        INVALID_TWO_FACTOR_COOKIE: t('byCode.INVALID_TWO_FACTOR_COOKIE'),
        ACCOUNT_DISABLED: t('byCode.ACCOUNT_DISABLED'),
        INVALID_TOKEN: t('byCode.INVALID_TOKEN'),
      },
      unreachable: t('unreachable'),
      tooManyAttempts: t('tooManyAttempts'),
    }),
    [t],
  );
}
