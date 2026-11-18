import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { NewEventForm } from '../../../../components/events/new-event/new-event-form';
import { getEventDirectory } from '../../../../lib/server/event-directory';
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

  const [t, events] = await Promise.all([
    getTranslations('eventForm'),
    getEventDirectory(organization.id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('newTitle')} />
      <NewEventForm
        canList={organization.features.discovery}
        currency={organization.currency}
        homeTimeZone={organization.timeZone}
        organizationId={organization.id}
        // The newest event's policy, as an organiser keeps one across their events.
        refundPolicy={
          events.find(({ refundPolicy }) => refundPolicy !== null)?.refundPolicy ?? null
        }
      />
    </div>
  );
}
