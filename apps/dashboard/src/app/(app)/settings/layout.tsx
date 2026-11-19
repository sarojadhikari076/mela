import { hasCurrentTerms, roleCan } from '@mela/contracts';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { TermsBanner } from '../../../components/organizations/terms-banner';
import { getActiveMembership } from '../../../lib/server/session';
import { SettingsLayout } from '../../../shared/settings/settings-layout';
import {
  SETTINGS_HREFS,
  settingsPagesFor,
  type SettingsPageId,
} from '../../../shared/settings/settings-pages';

export type SettingsAreaLayoutProps = { children: ReactNode };

/** Organisation settings, one page each under one sub-navigation (decision 841). */
export default async function SettingsAreaLayout({ children }: SettingsAreaLayoutProps) {
  const [t, organization] = await Promise.all([getTranslations('settings'), getActiveMembership()]);
  const pages: SettingsPageId[] = organization
    ? settingsPagesFor({
        role: organization.role,
        offers: organization.offers,
        currency: organization.currency,
      })
    : ['general'];

  return (
    <SettingsLayout
      banner={
        organization &&
        roleCan(organization.role, 'write', 'Organization') &&
        !hasCurrentTerms(organization.termsVersion) && (
          <TermsBanner
            organizationId={organization.id}
            termsUrl={`${process.env.WEB_URL ?? ''}/organiser-terms`}
          />
        )
      }
      items={pages.map((page) => ({ href: SETTINGS_HREFS[page], label: t(`pages.${page}`) }))}
      label={t('pages.label')}
      title={t('title')}
    >
      {children}
    </SettingsLayout>
  );
}
