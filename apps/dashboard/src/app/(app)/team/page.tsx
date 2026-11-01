import { listMembersQuerySchema, ORGANIZATION_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';

import { ListScope } from '../../../components/data/list-scope';
import { ListToolbar } from '../../../components/data/list-toolbar';
import { ForbiddenSection } from '../../../components/shell/empty-section';
import { PageHeader } from '../../../components/shell/page-header';
import { InviteButton } from '../../../components/team/invite-button';
import { MembersTable } from '../../../components/team/members-table';
import { PendingInvitations } from '../../../components/team/pending-invitations';
import { readListParams } from '../../../lib/list-params';
import { ROLE_LABELS } from '../../../lib/roles';
import { getActiveMembership, getInvitations, getMembers } from '../../../lib/session';

export const metadata: Metadata = { title: 'Team · TicketPulse' };

const TITLE = 'Team';
const DESCRIPTION = 'Choose who can help run your events.';

const ROLE_FILTER = {
  param: 'role',
  label: 'Filter by role',
  allLabel: 'All roles',
  options: ORGANIZATION_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] })),
};

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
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
    <div className="flex flex-col gap-8">
      <PageHeader
        actions={<InviteButton actorRole={organization.role} organizationId={organization.id} />}
        description={DESCRIPTION}
        title={TITLE}
      />
      <div className="flex flex-col gap-4">
        <ListScope>
          <ListToolbar filters={[ROLE_FILTER]} searchLabel="Search names and emails" />
          <MembersTable
            actorRole={organization.role}
            organizationId={organization.id}
            page={members}
          />
        </ListScope>
      </div>
      {invitations && invitations.length > 0 && (
        <PendingInvitations invitations={invitations} organizationId={organization.id} />
      )}
    </div>
  );
}
