'use client';

import { toast } from '@heroui/react';
import { attempt, meControllerUpdate } from '@mela/api-client';
import { LANGUAGES, type Language } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { Segmented } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';

import { LANGUAGE_COOKIE, LANGUAGE_COOKIE_MAX_AGE_SECONDS } from '../../i18n/language';
import { browserApi } from '../../lib/browser/browser-api';

/** Each language named in itself, so someone who reads only one can find it (decision 442). */
const NAMES: Record<Language, string> = { en: 'English', ne: 'नेपाली' };

/**
 * The dashboard's language, saved on the account so it follows the person to any device, and in a
 * cookie so the sign-in page speaks it next time too. The page is then drawn again in it.
 */
export function LanguageSegment() {
  const t = useTranslations('account');
  const language = useLocale();
  const router = useRouter();
  const [isSaving, startSaving] = useTransition();

  function choose(next: string) {
    const chosen = LANGUAGES.find((candidate) => candidate === next);

    if (!chosen || chosen === language || isSaving) {
      return;
    }

    startSaving(async () => {
      const result = await attempt(() =>
        meControllerUpdate({ client: browserApi, body: { language: chosen } }),
      );

      if (!result.ok) {
        toast.danger(t('languageFailed'));
        return;
      }

      document.cookie = `${LANGUAGE_COOKIE}=${chosen}; path=/; max-age=${String(LANGUAGE_COOKIE_MAX_AGE_SECONDS)}; samesite=lax`;
      router.refresh();
    });
  }

  return (
    <Segmented
      label={t('language')}
      options={LANGUAGES.map((id) => ({
        id,
        label: NAMES[id],
        ...(id !== language && { lang: LANGUAGE_LOCALES[id] }),
      }))}
      value={language}
      onChange={choose}
    />
  );
}
