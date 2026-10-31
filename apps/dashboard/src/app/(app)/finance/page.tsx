import type { Metadata } from 'next';

import { EmptySection } from '../../../components/shell/empty-section';

export const metadata: Metadata = { title: 'Finance · TicketPulse' };

export default function FinancePage() {
  return (
    <EmptySection
      title="Finance"
      description="Track sales, refunds and payouts."
      emptyTitle="No sales yet"
      emptyHint="Sales and payouts will appear here after your first order."
    />
  );
}
