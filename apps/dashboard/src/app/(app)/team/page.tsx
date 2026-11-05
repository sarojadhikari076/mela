import {
  listMembersQuerySchema,
  ORGANIZATION_ROLE_LABELS,
  ORGANIZATION_ROLES,
} from '@ticketpulse/contracts';
import type { Metadata } from 'next';

import { InviteButton } from '../../../components/team/invite-button';
import { MembersTable } from '../../../components/team/members-table';
import { PendingInvitations } from '../../../components/team/pending-invitations';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { getActiveMembership, getInvitations, getMembers } from '../../../lib/server/session';
import { ListPage } from '../../../shared/data/list-page';
import { ListScope } from '../../../shared/data/list-scope';
import { ListToolbar } from '../../../shared/data/list-toolbar';
import { ForbiddenSection } from '../../../shared/shell/empty-section';
import { PageHeader } from '../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Team · TicketPulse' };

const TITLE = 'Team';
const DESCRIPTION = 'Choose who can help run your events.';

const ROLE_FILTER = {
  param: 'role',
  label: 'Filter by role',
  allLabel: 'All roles',
  options: ORGANIZATION_ROLES.map((value) => ({ value, label: ORGANIZATION_ROLE_LABELS[value] })),
};

export type TeamPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function TeamPage({ searchParams }: TeamPageProps) {
  const organization = await getActiveMembership();
  const query = readListParams(listMembersQuerySchema, await searchParams);
  const [members, invitations] = organization
    ? await Promise.all([getMembers(organization.id, query), getInvitations(organization.id)])
    : [null, null];

  if (!organization || !members) {
    return (
      <ForbiddenSection
        description={DESCRIPTION}
        emptyTitle="Only owners and admins can see the team"
        title={TITLE}
      />
    );
  }

  return (
    <ListPage>
      <PageHeader
        actions={<InviteButton actorRole={organization.role} organizationId={organization.id} />}
        description={DESCRIPTION}
        title={TITLE}
      />
      {invitations && invitations.length > 0 && (
        <PendingInvitations invitations={invitations} organizationId={organization.id} />
      )}
      <ListScope>
        <ListToolbar filters={[ROLE_FILTER]} searchLabel="Search names and emails" />
        <MembersTable
          actorRole={organization.role}
          organizationId={organization.id}
          page={members}
        />
      </ListScope>
    </ListPage>
  );
}
