import type { Metadata } from 'next';

import { EmptySection } from '../../../components/shell/empty-section';
import { PageHeader } from '../../../components/shell/page-header';
import { InviteButton } from '../../../components/team/invite-button';
import { MembersTable } from '../../../components/team/members-table';
import { PendingInvitations } from '../../../components/team/pending-invitations';
import { getActiveMembership, getInvitations, getMembers } from '../../../lib/session';

export const metadata: Metadata = { title: 'Team · TicketPulse' };

const TITLE = 'Team';
const DESCRIPTION = 'Choose who can help run your events.';

export default async function TeamPage() {
  const organization = await getActiveMembership();
  const [members, invitations] = organization
    ? await Promise.all([getMembers(organization.id), getInvitations(organization.id)])
    : [null, null];

  if (!organization || !members) {
    return (
      <EmptySection
        title={TITLE}
        description={DESCRIPTION}
        emptyTitle="Only owners and admins can see the team"
        emptyHint="Ask your organisation's owner if you need access."
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader title={TITLE} description={DESCRIPTION} />
        <InviteButton actorRole={organization.role} organizationId={organization.id} />
      </div>
      <MembersTable
        actorRole={organization.role}
        members={members}
        organizationId={organization.id}
      />
      {invitations && invitations.length > 0 && (
        <PendingInvitations invitations={invitations} organizationId={organization.id} />
      )}
    </div>
  );
}
