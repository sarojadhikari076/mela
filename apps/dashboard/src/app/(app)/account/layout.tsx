import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { ACCOUNT_HREFS, ACCOUNT_PAGES } from '../../../shared/settings/account-pages';
import { SettingsLayout } from '../../../shared/settings/settings-layout';

export type AccountAreaLayoutProps = { children: ReactNode };

/** The person's own settings, under the same layout as the organisation's (decision 844). */
export default async function AccountAreaLayout({ children }: AccountAreaLayoutProps) {
  const t = await getTranslations('accountPage');

  return (
    <SettingsLayout
      items={ACCOUNT_PAGES.map((page) => ({
        href: ACCOUNT_HREFS[page],
        label: t(`pages.${page}`),
      }))}
      label={t('pages.label')}
      title={t('title')}
    >
      {children}
    </SettingsLayout>
  );
}
