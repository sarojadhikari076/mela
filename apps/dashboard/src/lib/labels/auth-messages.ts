import type { useTranslations } from 'next-intl';

import en from '../../../messages/en/core.json';

/** The `auth.provider` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type ProviderWords = ReturnType<typeof useTranslations<'auth.provider'>>;

type ProviderCode = keyof (typeof en)['auth']['provider'];

const isProviderCode = (code: string): code is ProviderCode => code in en.auth.provider;

/**
 * What Better Auth puts in `?error=` when it sends someone back from Google or Apple, in the
 * page's language. Anything else gets the general message, because the codes are for developers.
 */
export function providerErrorMessage(code: string | undefined, t: ProviderWords): string | null {
  if (!code) {
    return null;
  }

  return isProviderCode(code) ? t(code) : t('failed');
}
