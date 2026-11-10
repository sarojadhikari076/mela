'use client';

import { formatCount, formatMoney } from '@mela/i18n';
import type { Route } from 'next';

import { AppLink } from '../../shared/app-link';
import type { DataColumn } from '../../shared/data/data-grid';
import { EventArtwork } from '../../shared/event-artwork';

import { EventMenu, eventHref, StatusChip, type EventRow } from './event-card';

export type EventColumnsArgs = {
  canEdit: boolean;
  showSales: boolean;
};

export function eventColumns({ canEdit, showSales }: EventColumnsArgs): DataColumn<EventRow>[] {
  return [
    {
      id: 'name',
      header: 'Event',
      isRowHeader: true,
      allowsSorting: true,
      cell: (event) => (
        <AppLink
          prefetchOnHover
          className="flex items-center gap-3 font-medium outline-none hover:underline focus-visible:underline"
          href={eventHref(event) as Route}
        >
          <EventArtwork
            className="size-9 shrink-0 rounded-md !p-0 [&>span]:hidden"
            id={event.id}
            imageUrl={event.coverImageUrl}
            name={event.name}
          />
          {event.name}
        </AppLink>
      ),
    },
    {
      id: 'startsAt',
      card: 'meta' as const,
      header: 'Starts',
      allowsSorting: true,
      from: 'roomy',
      cell: ({ startsLabel }) => <span className="whitespace-nowrap">{startsLabel}</span>,
    },
    {
      id: 'venue',
      card: 'meta' as const,
      header: 'Venue',
      from: 'widest',
      cell: ({ venueName, city }) => `${venueName}, ${city}`,
    },
    ...(showSales
      ? [
          {
            id: 'sold',
            card: 'meta' as const,
            header: 'Sold',
            from: 'wide' as const,
            align: 'end' as const,
            cell: ({ sales }: EventRow) => (
              <span className="tabular-nums">{formatCount(sales?.items ?? 0)}</span>
            ),
          },
          {
            id: 'gross',
            card: 'amount' as const,
            header: 'Revenue',
            from: 'wide' as const,
            align: 'end' as const,
            cell: ({ sales }: EventRow) => (
              <span className="tabular-nums">
                {sales ? formatMoney(sales.gross) : <span className="text-muted">–</span>}
              </span>
            ),
          },
        ]
      : []),
    {
      id: 'status',
      card: 'state' as const,
      header: 'Status',
      allowsSorting: true,
      cell: (event) => <StatusChip event={event} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      isHeaderHidden: true,
      align: 'end',
      cell: (event) => <EventMenu canEdit={canEdit} event={event} />,
    },
  ];
}
