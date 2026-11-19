import { ArrowUpRightFromSquare } from '@gravity-ui/icons';
import { Link } from '@heroui/react';
import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { OrganizationProfileForm } from '../../../../components/settings/organization-profile-form';
import { getActiveMembership, getOrganizationPublicProfile } from '../../../../lib/server/session';
import { Panel } from '../../../../shared/panel';
import { ForbiddenSection } from '../../../../shared/shell/empty-section';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.pages');

  return { title: `${t('profile')} · Mela` };
}

export default async function PublicProfilePage() {
  const [t, organization] = await Promise.all([getTranslations('settings'), getActiveMembership()]);

  if (!organization || !roleCan(organization.role, 'write', 'Organization')) {
    return <ForbiddenSection emptyTitle={t('forbidden')} level={2} title={t('pages.profile')} />;
  }

  const profile = await getOrganizationPublicProfile(organization.id);

  if (!profile) {
    return <ForbiddenSection emptyTitle={t('forbidden')} level={2} title={t('pages.profile')} />;
  }

  return (
    <Panel
      action={
        <Link
          className="text-sm whitespace-nowrap"
          href={`${process.env.WEB_URL ?? ''}/o/${organization.slug}`}
          rel="noreferrer"
          target="_blank"
        >
          {t('profile.viewPage')}
          <ArrowUpRightFromSquare aria-hidden className="size-3.5" />
        </Link>
      }
      className="max-w-3xl"
      description={t('profile.description')}
      title={t('pages.profile')}
    >
      <OrganizationProfileForm organizationId={organization.id} profile={profile} />
    </Panel>
  );
}
