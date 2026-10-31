import type { Metadata } from 'next';

import { EmptySection } from '../../../components/shell/empty-section';

export const metadata: Metadata = { title: 'Team · TicketPulse' };

export default function TeamPage() {
  return (
    <EmptySection
      title="Team"
      description="Choose who can help run your events."
      emptyTitle="Just you so far"
      emptyHint="Team members will appear here once invites are available."
    />
  );
}
