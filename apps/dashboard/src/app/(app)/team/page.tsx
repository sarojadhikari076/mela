import { Paragraph } from '@heroui/react';
import type { Metadata } from 'next';

import { MembersTable } from '../../../components/members-table';
import { EmptySection } from '../../../components/shell/empty-section';
import { PageHeader } from '../../../components/shell/page-header';
import { getActiveMembership, getMembers } from '../../../lib/session';

export const metadata: Metadata = { title: 'Team · TicketPulse' };

const TITLE = 'Team';
const DESCRIPTION = 'Choose who can help run your events.';

export default async function TeamPage() {
  const organization = await getActiveMembership();
  const members = organization && (await getMembers(organization.id));

  if (!members) {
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
      <PageHeader title={TITLE} description={DESCRIPTION} />
      <MembersTable members={members} />
      <Paragraph size="sm" className="text-muted">
        Inviting team members is coming soon.
      </Paragraph>
    </div>
  );
}
