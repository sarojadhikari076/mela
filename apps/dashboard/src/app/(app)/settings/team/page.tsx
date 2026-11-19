import { listMembersQuerySchema, ORGANIZATION_ROLES } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { InviteButton } from '../../../../components/team/invite-button';
import { MembersTable } from '../../../../components/team/members-table';
import { PendingInvitations } from '../../../../components/team/pending-invitations';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getActiveMembership, getInvitations, getMembers } from '../../../../lib/server/session';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { ForbiddenSection } from '../../../../shared/shell/empty-section';
import { PageHeader } from '../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../shared/templates/list-template';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('team');

  return { title: `${t('title')} · Mela` };
}

export type TeamPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function TeamPage({ searchParams }: TeamPageProps) {
  const t = await getTranslations('team');
  const roles = await getTranslations('roles');
  const organization = await getActiveMembership();
  const query = readListParams(listMembersQuerySchema, await searchParams);
  const [members, invitations] = organization
    ? await Promise.all([getMembers(organization.id, query), getInvitations(organization.id)])
    : [null, null];

  const roleFilter = {
    param: 'role',
    label: t('filterLabel'),
    allLabel: t('allRoles'),
    options: ORGANIZATION_ROLES.map((value) => ({ value, label: roles(value) })),
  };

  if (!organization || !members) {
    return <ForbiddenSection emptyTitle={t('forbidden')} level={2} title={t('title')} />;
  }

  // Under Settings since decision 841, so its title is the page's, below the area's.
  return (
    <ListTemplate>
      <PageHeader
        actions={<InviteButton actorRole={organization.role} organizationId={organization.id} />}
        level={2}
        title={t('title')}
      />
      {invitations && invitations.length > 0 && (
        <PendingInvitations invitations={invitations} organizationId={organization.id} />
      )}
      <ListScope>
        <ListToolbar filters={[roleFilter]} searchLabel={t('search')} />
        <MembersTable
          actorRole={organization.role}
          organizationId={organization.id}
          page={members}
        />
      </ListScope>
    </ListTemplate>
  );
}
