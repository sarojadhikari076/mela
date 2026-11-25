'use client';

import { LANGUAGE_NAMES, LANGUAGES } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { Segmented } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';

import { LANGUAGE_COOKIE, LANGUAGE_COOKIE_MAX_AGE_SECONDS } from '../../i18n/language';

/**
 * The language of the pages before signing in, which a family reaching sign-up in Nepali needs
 * before anything else (decision 1123). Signed out there is no account to save it to, so it is
 * this browser's cookie, which the API reads when the account is made.
 */
export function AuthLanguage() {
  const t = useTranslations('account');
  const language = useLocale();
  const router = useRouter();

  return (
    <Segmented
      label={t('language')}
      options={LANGUAGES.map((id) => ({
        id,
        label: LANGUAGE_NAMES[id],
        ...(id !== language && { lang: LANGUAGE_LOCALES[id] }),
      }))}
      value={language}
      onChange={(next) => {
        document.cookie = `${LANGUAGE_COOKIE}=${next}; path=/; max-age=${String(LANGUAGE_COOKIE_MAX_AGE_SECONDS)}; samesite=lax`;
        router.refresh();
      }}
    />
  );
}
