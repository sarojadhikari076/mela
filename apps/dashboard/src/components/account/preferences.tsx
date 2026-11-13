'use client';

import { ThemeSegment } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { LanguageSegment } from '../../shared/shell/language-segment';

/**
 * The same two switches the account menu carries, here with room to say what each one is. The
 * language is saved on the account and follows the person; the theme is this browser's.
 */
export function Preferences() {
  const t = useTranslations('accountPage.preferences');
  const menu = useTranslations('account');

  return (
    <dl className="flex flex-col divide-y divide-separator">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-sm font-medium">{menu('language')}</dt>
          <dd className="text-xs text-muted">{t('languageNote')}</dd>
        </div>
        <LanguageSegment />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-sm font-medium">{menu('theme')}</dt>
          <dd className="text-xs text-muted">{t('themeNote')}</dd>
        </div>
        <ThemeSegment
          labels={{
            theme: menu('theme'),
            system: menu('system'),
            light: menu('light'),
            dark: menu('dark'),
          }}
        />
      </div>
    </dl>
  );
}
