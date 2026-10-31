import { EventNav } from '../../../../../components/shell/event-nav';
import { getActiveMembership, getEvent } from '../../../../../lib/session';

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export default async function EventNavSlot({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event =
    organization && UUID.test(eventId) ? await getEvent(organization.id, eventId) : null;

  return event ? <EventNav eventId={event.id} name={event.name} /> : null;
}
