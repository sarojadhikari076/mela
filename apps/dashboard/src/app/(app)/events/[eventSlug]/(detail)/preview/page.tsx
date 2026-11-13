import { roleCan } from '@mela/contracts';
import { eventWhen } from '@mela/i18n';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { EventPreviewWorkspace } from '../../../../../../components/events/event-preview-workspace';
import { requireEvent, type EventRouteProps } from '../../../../../../lib/server/event-route';
import { getCategories, getTicketTypes } from '../../../../../../lib/server/session';
import { PageHeader } from '../../../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('eventPreview');

  return { title: `${t('metaTitle')} · Mela` };
}

const EDITABLE_STATUSES = new Set(['DRAFT', 'PUBLISHED']);

export default async function EventPreviewPage({ params }: EventRouteProps) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/preview');
  const eventId = event.id;

  const [categories, tickets, language, t] = await Promise.all([
    getCategories(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
    getLocale(),
    getTranslations('eventPreview'),
  ]);

  return (
    <div className="flex flex-col gap-6">
      {/* The storefront's page below has the event's name as its `h1`, as it does when live. */}
      <PageHeader level={2} title={t('metaTitle')} />
      <EventPreviewWorkspace
        // A publish or an edit elsewhere changes the version, so the form starts again from it.
        key={event.version}
        brand={organization.brandColor}
        canEdit={
          roleCan(organization.role, 'write', 'Event') && EDITABLE_STATUSES.has(event.status)
        }
        categories={categories}
        event={event}
        organizationId={organization.id}
        organiser={organization.name}
        savedWhen={eventWhen(event.startsAt, { timeZone: event.timezone, language })}
        tickets={tickets}
      />
    </div>
  );
}
