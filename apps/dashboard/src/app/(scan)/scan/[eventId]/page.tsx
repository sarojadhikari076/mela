import { notFound } from 'next/navigation';

import { ScannerApp } from '../../../../components/scanner/scanner-app';
import { getActiveMembership, getEvent } from '../../../../lib/session';

export default async function ScanEventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const active = await getActiveMembership();
  const event = active && (await getEvent(active.id, eventId));

  if (!active || !event) {
    notFound();
  }

  return (
    <ScannerApp
      eventId={event.id}
      eventName={event.name}
      organizationId={active.id}
      timeZone={event.timezone}
    />
  );
}
