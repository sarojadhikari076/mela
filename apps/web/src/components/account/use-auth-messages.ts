import { authFailureMessage, type AuthMessages } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import type { AuthAnswer } from '../../lib/buyer-auth';

/** Better Auth's refusals, and Mela's own (decision 1034), in the reader's language. */
function useAuthMessages(): AuthMessages {
  const t = useTranslations('account.signIn.errors');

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

/** What a call came to: why it failed in the reader's words, or null, and Better Auth's answer. */
export type Attempted<Answer> = { problem: string | null; answer: Answer | null };

/**
 * Runs one of Better Auth's calls and says why it failed in the reader's words, or null once it
 * went through. A call that throws never reached Mela.
 */
export function useAuthAttempt() {
  const messages = useAuthMessages();

  return async <Answer extends AuthAnswer>(
    call: () => Promise<Answer>,
  ): Promise<Attempted<Answer>> => {
    try {
      const answer = await call();

      return {
        problem: answer.error === null ? null : authFailureMessage(answer.error, messages),
        answer,
      };
    } catch {
      return { problem: messages.unreachable, answer: null };
    }
  };
}
