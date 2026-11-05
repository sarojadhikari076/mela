'use client';

import {
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
} from '@heroui/react';
import type { EventSales } from '@ticketpulse/contracts';
import { formatCount, formatMoney } from '@ticketpulse/i18n';
import type { Route } from 'next';

import { TextLink } from '../../shared/text-link';

const SMALL_UP = 'hidden sm:table-cell';

export type EventRevenueTableProps = {
  rows: (EventSales & { name: string; slug: string | null })[];
};

export function EventRevenueTable({ rows }: EventRevenueTableProps) {
  return (
    <TableRoot>
      <TableScrollContainer>
        <TableContent aria-label="Revenue by event">
          <TableHeader>
            <TableColumn isRowHeader>Event</TableColumn>
            <TableColumn className={`text-end ${SMALL_UP}`}>Orders</TableColumn>
            <TableColumn className={`text-end ${SMALL_UP}`}>Sold</TableColumn>
            <TableColumn className="text-end">Buyers paid</TableColumn>
            <TableColumn className="text-end">You receive</TableColumn>
          </TableHeader>
          <TableBody>
            {rows.map(({ eventId, slug, name, orders, items, gross, organiserReceives }) => (
              <TableRow key={eventId} id={eventId}>
                <TableCell>
                  {slug ? (
                    <TextLink
                      prefetchOnHover
                      className="font-medium no-underline hover:underline"
                      href={`/events/${slug}` as Route}
                    >
                      {name}
                    </TextLink>
                  ) : (
                    <span className="font-medium">{name}</span>
                  )}
                </TableCell>
                <TableCell className={`text-end tabular-nums ${SMALL_UP}`}>
                  {formatCount(orders)}
                </TableCell>
                <TableCell className={`text-end tabular-nums ${SMALL_UP}`}>
                  {formatCount(items)}
                </TableCell>
                <TableCell className="text-end tabular-nums">{formatMoney(gross)}</TableCell>
                <TableCell className="text-end tabular-nums">
                  {formatMoney(organiserReceives)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContent>
      </TableScrollContainer>
    </TableRoot>
  );
}
