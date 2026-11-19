import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { OrganisationList } from '../../../../components/account/organisation-list';
import { getMyOrganizations } from '../../../../lib/server/account';
import { getActiveMembership } from '../../../../lib/server/session';
import { ActionLink } from '../../../../shared/action-link';
import { Panel } from '../../../../shared/panel';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('accountPage.pages');

  return { title: `${t('organisations')} · Mela` };
}

/** Every organisation the person is in, with their role, to switch to or leave (decision 848). */
export default async function OrganisationsPage() {
  const [organisations, active, t] = await Promise.all([
    getMyOrganizations(),
    getActiveMembership().catch(() => null),
    getTranslations('accountPage.organisations'),
  ]);

  return (
    <Panel
      action={<ActionLink href="/organizations/new">{t('create')}</ActionLink>}
      className="max-w-3xl"
      title={t('title')}
    >
      <OrganisationList
        organisations={organisations.map((organisation) => ({
          ...organisation,
          isCurrent: organisation.id === active?.id,
        }))}
      />
    </Panel>
  );
}
