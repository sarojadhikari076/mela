import type { Metadata } from 'next';

import { EmptySection } from '../../../components/shell/empty-section';

export const metadata: Metadata = { title: 'Events · TicketPulse' };

export default function EventsPage() {
  return (
    <EmptySection
      title="Events"
      description="Create events and manage their tickets."
      emptyTitle="No events yet"
      emptyHint="Your events will appear here once you create one."
    />
  );
}
