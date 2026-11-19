import { Alert } from '@heroui/react';
import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { EventForm } from '../../../../../../components/events/event-form';
import { EventImages } from '../../../../../../components/events/event-images';
import { requireEvent, type EventRouteProps } from '../../../../../../lib/server/event-route';
import { PageHeader } from '../../../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('eventForm');

  return { title: `${t('settingsMetaTitle')} · Mela` };
}

/** Everything about an event that isn't a ticket, split up so nothing is a long scroll. */
export default async function EventSettingsPage({ params }: EventRouteProps) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/settings');

  if (!roleCan(organization.role, 'write', 'Event')) {
    redirect(`/events/${event.slug}`);
  }

  const isEditable = event.status === 'DRAFT' || event.status === 'PUBLISHED';
  const t = await getTranslations('eventForm');

  return (
    // The title is 8px over the tabs, as every title with tabs under it is (decision 901).
    <div className="flex flex-col gap-2">
      <PageHeader level={2} title={t('settingsMetaTitle')} />
      {!isEditable && (
        <Alert className="my-2">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{t('lockedTitle')}</Alert.Title>
            <Alert.Description>{t('lockedBody')}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      <EventForm
        canEdit={isEditable}
        currency={event.currency}
        event={event}
        {...(isEditable && {
          images: <EventImages event={event} organizationId={organization.id} />,
        })}
        layout="tabs"
        organizationId={organization.id}
      />
    </div>
  );
}
