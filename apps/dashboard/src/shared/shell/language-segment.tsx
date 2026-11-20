'use client';

import { LANGUAGE_NAMES, LANGUAGES } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { Segmented } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { useChooseLanguage } from './use-account-actions';

/** The dashboard's language, chosen in the account menu (decision 442). */
export function LanguageSegment() {
  const t = useTranslations('account');
  const { language, choose } = useChooseLanguage();

  return (
    <Segmented
      label={t('language')}
      options={LANGUAGES.map((id) => ({
        id,
        label: LANGUAGE_NAMES[id],
        ...(id !== language && { lang: LANGUAGE_LOCALES[id] }),
      }))}
      value={language}
      onChange={choose}
    />
  );
}
