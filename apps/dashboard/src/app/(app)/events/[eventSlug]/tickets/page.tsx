import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { RegisterEventSubject } from '../../../../../components/events/event-actions';
import { EventSectionTabs } from '../../../../../components/events/event-tabs';
import { TicketBoard } from '../../../../../components/tickets/ticket-board';
import {
  getEventSubject,
  requireEvent,
  type EventRouteProps,
} from '../../../../../lib/server/event-route';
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

/**
 * The ticket board, the height of the window. Outside the event layout because it fills the page,
 * so it hands the event to the shell and draws the Tickets section's tabs itself (decision 890).
 */
export default async function EventTicketsPage({ params }: EventRouteProps) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/tickets');
  const eventId = event.id;

  const [subject, categories, pools, optionGroups, ticketTypes, timing, language] =
    await Promise.all([
      getEventSubject(organization, event),
      getCategories(organization.id, eventId),
      getPools(organization.id, eventId),
      getOptionGroups(organization.id, eventId),
      getTicketTypes(organization.id, eventId),
      getTranslations('ticketTiming'),
      getLocale(),
    ]);

  return (
    <PageFill>
      <RegisterEventSubject subject={subject} />
      <EventSectionTabs canEdit={subject.canEdit} eventSlug={event.slug} />
      <TicketBoard
        organizationId={organization.id}
        event={event}
        categories={categories}
        pools={pools}
        optionGroups={optionGroups}
        ticketTypes={toBoardTickets(ticketTypes, event, timing, language)}
        canEdit={subject.canEdit}
      />
    </PageFill>
  );
}
