import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { OptionGroupsManager } from '../../../../../../components/tickets/option-groups-manager';
import { requireEvent, type EventRouteProps } from '../../../../../../lib/server/event-route';
import { getOptionGroups, getTicketTypes } from '../../../../../../lib/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('options');

  return { title: `${t('metaTitle')} · Mela` };
}

export default async function EventOptionsPage({ params }: EventRouteProps) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/options');
  const eventId = event.id;

  const [groups, ticketTypes] = await Promise.all([
    getOptionGroups(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
  ]);

  return (
    <OptionGroupsManager
      organizationId={organization.id}
      eventId={event.id}
      currency={event.currency}
      groups={groups}
      ticketNames={Object.fromEntries(ticketTypes.map(({ id, name }) => [id, name]))}
      canEdit={roleCan(organization.role, 'write', 'Event')}
    />
  );
}
