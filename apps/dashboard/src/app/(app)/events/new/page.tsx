import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { EventForm } from '../../../../components/event-form';
import { PageBreadcrumbs } from '../../../../components/shell/page-breadcrumbs';
import { PageHeader } from '../../../../components/shell/page-header';
import { getActiveMembership } from '../../../../lib/session';

export const metadata: Metadata = { title: 'Create event · TicketPulse' };

export default async function NewEventPage() {
  const organization = await getActiveMembership();

  if (!organization || !EVENT_EDITOR_ROLES.includes(organization.role)) {
    redirect('/events');
  }

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumbs items={[{ label: 'Events', href: '/events' }, { label: 'Create event' }]} />
      <PageHeader title="Create event" description="It stays a draft until you publish it." />
      <EventForm organizationId={organization.id} />
    </div>
  );
}
