'use client';

import {
  Chip,
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
} from '@heroui/react';
import type { EventView } from '@ticketpulse/contracts';
import type { Route } from 'next';

import { EVENT_STATUS_LABELS } from '../lib/event-status';
import { TextLink } from './text-link';

/** `startsLabel` is formatted on the server, because browsers name timezones differently. */
export type EventRow = EventView & { startsLabel: string };

export function EventsTable({ events }: { events: EventRow[] }) {
  return (
    <TableRoot>
      <TableScrollContainer>
        <TableContent aria-label="Events">
          <TableHeader>
            <TableColumn isRowHeader>Event</TableColumn>
            <TableColumn>Starts</TableColumn>
            <TableColumn>Venue</TableColumn>
            <TableColumn>Status</TableColumn>
          </TableHeader>
          <TableBody>
            {events.map(({ id, name, startsLabel, venueName, city, status }) => (
              <TableRow key={id} id={id}>
                <TableCell>
                  <TextLink href={`/events/${id}` as Route}>{name}</TextLink>
                </TableCell>
                <TableCell>{startsLabel}</TableCell>
                <TableCell>
                  {venueName}, {city}
                </TableCell>
                <TableCell>
                  <Chip size="sm">{EVENT_STATUS_LABELS[status]}</Chip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContent>
      </TableScrollContainer>
    </TableRoot>
  );
}
