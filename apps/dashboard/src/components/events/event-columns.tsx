'use client';

import { formatCount, formatMoney } from '@mela/i18n';
import type { Route } from 'next';
import type { useTranslations } from 'next-intl';

import { AppLink } from '../../shared/app-link';
import type { DataColumn } from '../../shared/data/data-grid';
import { EventArtwork } from '../../shared/event-artwork';

import { EventMenu, eventHref, EventStatusChip, type EventRow } from './event-card';

/** The `events.columns` messages, from `useTranslations`. */
export type EventColumnWords = ReturnType<typeof useTranslations<'events.columns'>>;

export type EventColumnsArgs = {
  canEdit: boolean;
  showSales: boolean;
  t: EventColumnWords;
};

export function eventColumns({ canEdit, showSales, t }: EventColumnsArgs): DataColumn<EventRow>[] {
  return [
    {
      id: 'name',
      header: t('event'),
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
      header: t('starts'),
      allowsSorting: true,
      from: 'roomy',
      cell: ({ startsLabel }) => <span className="whitespace-nowrap">{startsLabel}</span>,
    },
    {
      id: 'venue',
      card: 'meta' as const,
      header: t('venue'),
      from: 'widest',
      cell: ({ venueName, city }) => `${venueName}, ${city}`,
    },
    ...(showSales
      ? [
          {
            id: 'sold',
            card: 'meta' as const,
            header: t('sold'),
            from: 'wide' as const,
            align: 'end' as const,
            cell: ({ sales }: EventRow) => (
              <span className="tabular-nums">{formatCount(sales?.items ?? 0)}</span>
            ),
          },
          {
            id: 'gross',
            card: 'amount' as const,
            header: t('revenue'),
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
      header: t('status'),
      allowsSorting: true,
      cell: (event) => <EventStatusChip event={event} />,
    },
    {
      id: 'actions',
      header: t('actions'),
      isHeaderHidden: true,
      align: 'end',
      cell: (event) => <EventMenu canEdit={canEdit} event={event} />,
    },
  ];
}
