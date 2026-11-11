import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { EventForm } from '../../../../components/events/event-form';
import { getActiveMembership } from '../../../../lib/server/session';
import { PageHeader } from '../../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Create event · Mela' };

export default async function NewEventPage() {
  const organization = await getActiveMembership();

  if (!organization || !roleCan(organization.role, 'write', 'Event')) {
    redirect('/events');
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Create event" description="It stays a draft until you publish it." />
      <EventForm currency={organization.currency} layout="steps" organizationId={organization.id} />
    </div>
  );
}
