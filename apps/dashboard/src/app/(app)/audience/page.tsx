import type { Metadata } from 'next';

import { EmptySection } from '../../../components/shell/empty-section';

export const metadata: Metadata = { title: 'Audience · TicketPulse' };

export default function AudiencePage() {
  return (
    <EmptySection
      title="Audience"
      description="See who buys tickets and comes to your events."
      emptyTitle="No attendees yet"
      emptyHint="People who buy tickets will appear here."
    />
  );
}
