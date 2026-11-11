import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { EventTabs } from '../../../../../components/events/event-tabs';
import { TicketBoard } from '../../../../../components/tickets/ticket-board';
import { requireEvent, type EventRouteProps } from '../../../../../lib/server/event-route';
import {
  getCategories,
  getOptionGroups,
  getPools,
  getTicketTypes,
} from '../../../../../lib/server/session';
import { toBoardTickets } from '../../../../../lib/ticket-timing';
import { PageFill } from '../../../../../shared/shell/page-fill';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('tickets');

  return { title: `${t('metaTitle')} · Mela` };
}

export default async function EventTicketsPage({ params }: EventRouteProps) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/tickets');
  const eventId = event.id;

  const canEdit = roleCan(organization.role, 'write', 'Event');
  const [categories, pools, optionGroups, ticketTypes, timing, language] = await Promise.all([
    getCategories(organization.id, eventId),
    getPools(organization.id, eventId),
    getOptionGroups(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
    getTranslations('ticketTiming'),
    getLocale(),
  ]);

  return (
    <PageFill>
      <div className="lg:hidden">
        <EventTabs canEdit={canEdit} eventSlug={event.slug} />
      </div>
      <TicketBoard
        organizationId={organization.id}
        event={event}
        categories={categories}
        pools={pools}
        optionGroups={optionGroups}
        ticketTypes={toBoardTickets(ticketTypes, event, timing, language)}
        canEdit={canEdit}
      />
    </PageFill>
  );
}
