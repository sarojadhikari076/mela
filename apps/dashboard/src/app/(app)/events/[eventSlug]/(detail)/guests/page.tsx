import { listGuestsQuerySchema, roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { GuestsManager } from '../../../../../../components/guests/guests-manager';
import { requestTime } from '../../../../../../lib/event-summary';
import { readListParams } from '../../../../../../lib/list-params';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import { getGuests, getTicketTypes } from '../../../../../../lib/server/session';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';
import { PageHeader } from '../../../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('guest');

  return { title: `${t('title')} · Mela` };
}

const CLOSED = new Set(['CANCELLED', 'ARCHIVED']);

export default async function EventGuestsPage({ params, searchParams }: EventListRouteProps) {
  const t = await getTranslations('guest');
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/guests');
  const eventId = event.id;

  const now = requestTime();
  const query = readListParams(listGuestsQuerySchema, await searchParams);
  const [guests, tickets] = await Promise.all([
    getGuests(organization.id, eventId, query),
    getTicketTypes(organization.id, eventId),
  ]);

  if (!guests) {
    return (
      <ForbiddenSection
        level={2}
        description={t('description')}
        emptyTitle={t('forbidden')}
        title={t('title')}
      />
    );
  }

  return (
    <GuestsManager
      header={<PageHeader level={2} title={t('title')} />}
      canEdit={roleCan(organization.role, 'write', 'Guest')}
      canReadHealth={roleCan(organization.role, 'read', 'SensitiveAnswer')}
      canRefund={roleCan(organization.role, 'refund', 'Order')}
      eventId={event.id}
      isFiltered={Boolean(query.q ?? query.status)}
      isOpen={!CLOSED.has(event.status) && Date.parse(event.endsAt) > now}
      organizationId={organization.id}
      page={guests}
      tickets={tickets
        .filter(({ itemType, status }) => itemType === 'ADMISSION' && status !== 'ARCHIVED')
        .map(({ id, name }) => ({ id, name }))}
    />
  );
}
