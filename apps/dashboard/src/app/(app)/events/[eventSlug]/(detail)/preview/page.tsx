import { roleCan } from '@mela/contracts';
import { formatEventWhen } from '@mela/i18n';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { EventPreviewWorkspace } from '../../../../../../components/events/event-preview-workspace';
import { requireEvent, type EventRouteProps } from '../../../../../../lib/server/event-route';
import { getCategories, getTicketTypes } from '../../../../../../lib/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('eventPreview');

  return { title: `${t('metaTitle')} · Mela` };
}

const EDITABLE_STATUSES = new Set(['DRAFT', 'PUBLISHED']);

export default async function EventPreviewPage({ params }: EventRouteProps) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/preview');
  const eventId = event.id;

  const [categories, tickets, language] = await Promise.all([
    getCategories(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
    getLocale(),
  ]);

  return (
    <EventPreviewWorkspace
      // A publish or an edit elsewhere changes the version, so the form starts again from it.
      key={event.version}
      brand={organization.brandColor}
      canEdit={roleCan(organization.role, 'write', 'Event') && EDITABLE_STATUSES.has(event.status)}
      categories={categories}
      event={event}
      organizationId={organization.id}
      organiser={organization.name}
      savedWhen={formatEventWhen(event.startsAt, { timeZone: event.timezone, language })}
      tickets={tickets}
    />
  );
}
