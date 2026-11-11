'use client';

import {
  runAuthCallFor as forData,
  runAuthCallWith,
  type AuthFailure,
  type AuthMessages,
  type AuthResult,
} from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import en from '../../../messages/en/core.json';

type AuthErrorCode = keyof (typeof en)['auth']['errors']['byCode'];

const CODES = Object.keys(en.auth.errors.byCode) as AuthErrorCode[];

/**
 * Better Auth's refusals in the account's language (decision 442): the same table `auth-client.ts`
 * reads in English, under `auth.errors`. A component compares an error with one of these, such as
 * `INVALID_TOKEN`, rather than with English, so the check holds in either language.
 */
export function useAuthCalls() {
  const t = useTranslations('auth.errors');

  return useMemo(() => {
    const messages = {
      byCode: Object.fromEntries(CODES.map((code) => [code, t(`byCode.${code}`)])) as Record<
        AuthErrorCode,
        string
      >,
      unreachable: t('unreachable'),
      tooManyAttempts: t('tooManyAttempts'),
    } satisfies AuthMessages;

    return {
      messages,
      runAuthCall: (call: () => Promise<{ error: AuthFailure | null }>) =>
        runAuthCallWith(call, messages),
      runAuthCallFor: <Data>(
        call: () => Promise<{ data: Data | null; error: AuthFailure | null }>,
      ): Promise<AuthResult<Data>> => forData(call, messages),
    };
  }, [t]);
}
