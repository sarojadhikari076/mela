import type { Metadata } from 'next';

import { EmptySection } from '../../../components/shell/empty-section';

export const metadata: Metadata = { title: 'Settings · TicketPulse' };

export default function SettingsPage() {
  return (
    <EmptySection
      title="Settings"
      description="Manage your organisation and account."
      emptyTitle="Nothing to set up yet"
      emptyHint="Organisation settings will appear here once your organisation exists."
    />
  );
}
