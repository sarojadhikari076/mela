import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { EventForm } from '../../../../components/events/event-form';
import { getActiveMembership } from '../../../../lib/server/session';
import { PageHeader } from '../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('eventForm');

  return { title: `${t('newMetaTitle')} · Mela` };
}

export default async function NewEventPage() {
  const organization = await getActiveMembership();

  if (!organization || !roleCan(organization.role, 'write', 'Event')) {
    redirect('/events');
  }

  const t = await getTranslations('eventForm');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('newTitle')} description={t('newDescription')} />
      <EventForm
        currency={organization.currency}
        homeTimeZone={organization.timeZone}
        layout="steps"
        organizationId={organization.id}
      />
    </div>
  );
}
