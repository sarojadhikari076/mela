import { Card, Chip, Heading, Paragraph } from '@heroui/react';
import { EVENT_EDITOR_ROLES, type TicketSalesState } from '@ticketpulse/contracts';
import type { Metadata, Route } from 'next';
import { notFound } from 'next/navigation';

import { EventArtwork } from '../../../../../components/events/event-artwork';
import { EventImages } from '../../../../../components/events/event-images';
import { TextLink } from '../../../../../components/text-link';
import {
  getActiveMembership,
  getCategories,
  getEvent,
  getTicketTypes,
} from '../../../../../lib/session';
import {
  TICKET_SALES_STATE_COLORS,
  TICKET_SALES_STATE_LABELS,
} from '../../../../../lib/ticket-labels';

export const metadata: Metadata = { title: 'Event · TicketPulse' };

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="gap-1 p-4">
      <Paragraph size="sm" className="text-muted">
        {label}
      </Paragraph>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
    </Card>
  );
}

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

  const [categories, tickets] = await Promise.all([
    getCategories(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
  ]);
  const live = tickets.filter(({ status }) => status !== 'ARCHIVED');
  const inState = (state: TicketSalesState) =>
    live.filter(({ salesState }) => salesState === state).length;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Items" value={live.length} />
          <Stat label="On sale" value={inState('ON_SALE')} />
          <Stat label="Sold out" value={inState('SOLD_OUT')} />
          <Stat label="Paused" value={inState('PAUSED')} />
        </div>

        <section aria-label="Tickets by category" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <Heading level={2} className="text-lg">
              Tickets
            </Heading>
            <TextLink href={`/events/${event.id}/tickets` as Route}>Manage tickets</TextLink>
          </div>
          {categories.length === 0 ? (
            <Paragraph size="sm" className="text-muted">
              No tickets yet. Set them up in the ticket manager.
            </Paragraph>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {categories.map(({ id, name }) => {
                const items = live.filter(({ categoryId }) => categoryId === id);

                return (
                  <Card key={id} className="gap-2 p-4">
                    <Card.Title className="text-sm">{name}</Card.Title>
                    {items.length === 0 && (
                      <Paragraph size="sm" className="text-muted">
                        Nothing here yet.
                      </Paragraph>
                    )}
                    {items.map((ticket) => (
                      <div key={ticket.id} className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-sm">{ticket.name}</span>
                        <Chip
                          color={TICKET_SALES_STATE_COLORS[ticket.salesState]}
                          size="sm"
                          variant="soft"
                        >
                          {TICKET_SALES_STATE_LABELS[ticket.salesState]}
                        </Chip>
                      </div>
                    ))}
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="flex flex-col gap-4">
        <Card className="gap-0 overflow-hidden p-0">
          <EventArtwork
            className="h-40"
            id={event.id}
            imageUrl={event.coverImageUrl}
            name={event.name}
          />
          <div className="flex flex-col gap-3 p-4">
            <div className="flex flex-col text-sm">
              <span className="font-medium">{event.venueName}</span>
              <span className="text-muted">
                {event.venueAddress}, {event.city}
              </span>
            </div>
            <div className="flex flex-col text-sm">
              <span className="font-medium">Web address</span>
              <span className="truncate text-muted">/e/{event.slug}</span>
            </div>
            {event.description && (
              <Paragraph size="sm" className="whitespace-pre-line text-muted">
                {event.description}
              </Paragraph>
            )}
          </div>
        </Card>
        {EVENT_EDITOR_ROLES.includes(organization.role) && (
          <EventImages organizationId={organization.id} event={event} />
        )}
      </div>
    </div>
  );
}
