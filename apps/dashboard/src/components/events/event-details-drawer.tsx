'use client';

import { ArrowUpRightFromSquare, Calendar, MapPin, Ticket } from '@gravity-ui/icons';
import {
  Button,
  buttonVariants,
  Chip,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerFooter,
  DrawerHeading,
  Paragraph,
} from '@heroui/react';
import type { Route } from 'next';
import NextLink from 'next/link';
import type { ReactNode } from 'react';

import { EVENT_STATUS_LABELS, EVENT_STATUS_COLORS } from '../../lib/event-status';
import { SideDrawer } from '../side-drawer';
import type { EventRow } from './events-browser';
import { EventArtwork } from './event-artwork';

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 shrink-0 text-muted">{icon}</span>
      <div className="flex min-w-0 flex-col text-sm">{children}</div>
    </div>
  );
}

/** A quick look, without losing your place in the list. */
export function EventDetailsDrawer({
  event,
  canEdit,
  onEdit,
  onClose,
}: {
  event: EventRow;
  canEdit: boolean;
  onEdit: () => void;
  onClose: () => void;
}) {
  const { id, name, status, description, venueName, venueAddress, city, slug } = event;
  const { coverImageUrl } = event;

  return (
    <SideDrawer className="p-0" label={name} width="sm" onClose={onClose}>
      <DrawerCloseTrigger />
      <EventArtwork className="h-40 shrink-0" id={id} imageUrl={coverImageUrl} name={name} />
      {/* m-0 undoes the room HeroUI leaves for focus rings, which would poke past a p-0 panel. */}
      <DrawerBody className="m-0 flex flex-col gap-5 p-5">
        <div className="flex flex-col gap-2">
          <Chip className="self-start" color={EVENT_STATUS_COLORS[status]} size="sm" variant="soft">
            {EVENT_STATUS_LABELS[status]}
          </Chip>
          <DrawerHeading className="text-xl">{name}</DrawerHeading>
        </div>

        <div className="flex flex-col gap-3">
          <Fact icon={<Calendar aria-hidden />}>
            <span>{event.startsLabel}</span>
            <span className="text-muted">Until {event.endsLabel}</span>
          </Fact>
          <Fact icon={<MapPin aria-hidden />}>
            <span>{venueName}</span>
            <span className="text-muted">
              {venueAddress}, {city}
            </span>
          </Fact>
          <Fact icon={<Ticket aria-hidden />}>
            <span>/e/{slug}</span>
            <span className="text-muted">Public web address</span>
          </Fact>
        </div>

        {description && (
          <Paragraph size="sm" className="whitespace-pre-line text-muted">
            {description}
          </Paragraph>
        )}
      </DrawerBody>
      {/* Buttons share a row, and the main action takes a row of its own on phones. */}
      <DrawerFooter className="flex-wrap gap-2 p-5 pt-0">
        {canEdit && (
          <Button className="flex-1" variant="secondary" onPress={onEdit}>
            Edit
          </Button>
        )}
        <NextLink
          className={buttonVariants({ variant: 'secondary', className: 'flex-1' })}
          href={`/events/${id}/tickets` as Route}
        >
          Tickets
        </NextLink>
        <NextLink
          className={buttonVariants({
            variant: 'primary',
            className: 'basis-full sm:flex-1 sm:basis-auto',
          })}
          href={`/events/${id}` as Route}
        >
          Open event
          <ArrowUpRightFromSquare aria-hidden />
        </NextLink>
      </DrawerFooter>
    </SideDrawer>
  );
}
