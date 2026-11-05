import { GUEST_EDITOR_ROLES, listGuestsQuerySchema } from '@ticketpulse/contracts';
import type { Metadata } from 'next';

import { GuestsManager } from '../../../../../../components/guests/guests-manager';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';
import { requestTime } from '../../../../../../lib/event-summary';
import { readListParams } from '../../../../../../lib/list-params';
import { canReadHealthAnswers, canRefundOrders } from '../../../../../../lib/roles';
import { getGuests, getTicketTypes } from '../../../../../../lib/server/session';
import { requireEvent } from '../../../../../../lib/server/event-route';

export const metadata: Metadata = { title: 'Guest list · TicketPulse' };

const CLOSED = new Set(['CANCELLED', 'ARCHIVED']);

export default async function EventGuestsPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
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
        description="Artists, crew, press and friends, each with a ticket for the door."
        emptyTitle="Your role can't see the guest list"
        title="Guest list"
      />
    );
  }

  return (
    <GuestsManager
      canEdit={GUEST_EDITOR_ROLES.includes(organization.role)}
      canReadHealth={canReadHealthAnswers(organization.role)}
      canRefund={canRefundOrders(organization.role)}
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
