import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { BrandColorForm } from '../../../../components/settings/brand-color-form';
import { getActiveMembership } from '../../../../lib/server/session';
import { Panel } from '../../../../shared/panel';
import { ForbiddenSection } from '../../../../shared/shell/empty-section';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.pages');

  return { title: `${t('branding')} · Mela` };
}

export default async function BrandingPage() {
  const [t, organization] = await Promise.all([getTranslations('settings'), getActiveMembership()]);

  if (!organization || !roleCan(organization.role, 'write', 'Organization')) {
    return <ForbiddenSection emptyTitle={t('forbidden')} level={2} title={t('pages.branding')} />;
  }

  return (
    <Panel className="max-w-3xl" title={t('pages.branding')}>
      <BrandColorForm brandColor={organization.brandColor} organizationId={organization.id} />
    </Panel>
  );
}
