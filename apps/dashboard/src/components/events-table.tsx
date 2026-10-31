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
import { formatDateTime } from '@ticketpulse/i18n';
import type { Route } from 'next';

import { EVENT_STATUS_LABELS } from '../lib/event-status';
import { TextLink } from './text-link';

export function EventsTable({ events }: { events: EventView[] }) {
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
            {events.map(({ id, name, startsAt, timezone, venueName, city, status }) => (
              <TableRow key={id} id={id}>
                <TableCell>
                  <TextLink href={`/events/${id}` as Route}>{name}</TextLink>
                </TableCell>
                <TableCell>{formatDateTime(startsAt, { timeZone: timezone })}</TableCell>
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
