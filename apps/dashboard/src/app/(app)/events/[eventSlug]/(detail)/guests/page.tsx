import { listGuestsQuerySchema, roleCan } from '@mela/contracts';
import type { Metadata } from 'next';

import { GuestsManager } from '../../../../../../components/guests/guests-manager';
import { requestTime } from '../../../../../../lib/event-summary';
import { readListParams } from '../../../../../../lib/list-params';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import { getGuests, getTicketTypes } from '../../../../../../lib/server/session';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';

export const metadata: Metadata = { title: 'Guest list · Mela' };

const CLOSED = new Set(['CANCELLED', 'ARCHIVED']);

export default async function EventGuestsPage({ params, searchParams }: EventListRouteProps) {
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
        headingLevel={2}
        description="Artists, crew, press and friends, each with a ticket for the door."
        emptyTitle="Your role can't see the guest list"
        title="Guest list"
      />
    );
  }

  return (
    <GuestsManager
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
