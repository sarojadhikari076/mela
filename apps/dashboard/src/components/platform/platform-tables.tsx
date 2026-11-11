'use client';

import { Briefcase, Calendar } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import type { Page, PlatformEvent, PlatformOrganization } from '@mela/contracts';
import { formatCount, formatMoney } from '@mela/i18n';
import { Breakable } from '@mela/ui';
import type { Route } from 'next';
import NextLink from 'next/link';

import { formatAmounts } from '../../lib/amounts';
import {
  DISCOVERY_COLORS,
  DISCOVERY_LABELS,
  PAYOUT_COLORS,
  PAYOUT_LABELS,
} from '../../lib/labels/platform-labels';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { EventActions } from './event-actions';
import { Empty, LINK, type Dated } from './platform-table-parts';

/** Lifted out so the component is the table and not the column list. */
const ORGANIZATION_COLUMNS: DataColumn<Dated<PlatformOrganization>>[] = [
  {
    id: 'name',
    header: 'Organisation',
    isRowHeader: true,
    cell: ({ id, name, slug, suspendedAt }) => (
      <span className="flex flex-col whitespace-normal">
        <span className="flex flex-wrap items-center gap-2">
          <NextLink className={LINK} href={`/platform/organizations/${id}` as Route}>
            {name}
          </NextLink>
          {suspendedAt && (
            <Chip color="danger" size="sm" variant="soft">
              Suspended
            </Chip>
          )}
        </span>
        <span className="on-card-hidden text-xs text-muted">{slug}</span>
      </span>
    ),
  },
  {
    id: 'owner',
    card: 'meta',
    header: 'Owner',
    from: 'widest',
    cell: ({ ownerName, ownerEmail }) =>
      ownerName ? (
        <span className="flex flex-col whitespace-normal">
          <span>{ownerName}</span>
          {ownerEmail && (
            <Breakable className="on-card-hidden text-xs text-muted" value={ownerEmail} />
          )}
        </span>
      ) : (
        <span className="text-muted">Nobody</span>
      ),
  },
  {
    id: 'payouts',
    card: 'state',
    header: 'Payouts',
    from: 'wide',
    cell: ({ payouts }) => (
      <Chip className="whitespace-nowrap" color={PAYOUT_COLORS[payouts]} size="sm" variant="soft">
        {PAYOUT_LABELS[payouts]}
      </Chip>
    ),
  },
  {
    id: 'events',
    card: 'meta',
    header: 'Events',
    align: 'end',
    from: 'wide',
    cell: ({ eventCount, publishedEventCount }) => (
      <span className="tabular-nums">
        {formatCount(publishedEventCount)}
        <span className="text-muted"> of {formatCount(eventCount)}</span>
      </span>
    ),
  },
  {
    id: 'gross',
    card: 'amount',
    header: 'Buyers paid',
    align: 'end',
    cell: ({ gross, orders }) => (
      <span className="flex flex-col items-end tabular-nums">
        <span>{formatAmounts(gross)}</span>
        <span className="on-card-hidden text-xs text-muted">{formatCount(orders)} orders</span>
      </span>
    ),
  },
  {
    id: 'fee',
    card: 'off',
    header: 'Our fees',
    align: 'end',
    from: 'roomy',
    cell: ({ platformFee }) => <span className="tabular-nums">{formatAmounts(platformFee)}</span>,
  },
  {
    id: 'joined',
    card: 'meta',
    header: 'Joined',
    from: 'widest',
    cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
  },
];

export type OrganizationsTableProps = { page: Page<Dated<PlatformOrganization>> };

export function OrganizationsTable({ page }: OrganizationsTableProps) {
  return (
    <DataGrid
      columns={ORGANIZATION_COLUMNS}
      empty={<Empty icon={Briefcase} title="No organisations match" />}
      getRowId={({ id }) => id}
      label="Organisations"
      page={page}
      rowHref={({ id }) => `/platform/organizations/${id}`}
    />
  );
}

type EventColumnsArgs = {
  canAct: boolean;
  showOrganization: boolean;
  webUrl: string;
};

/** Each event, with its listing, takedown and the organiser who runs it. */
function eventColumns({
  canAct,
  showOrganization,
  webUrl,
}: EventColumnsArgs): DataColumn<Dated<PlatformEvent>>[] {
  return [
    {
      id: 'name',
      header: 'Event',
      isRowHeader: true,
      cell: ({ name, city, venueName, takenDownAt, takedownReason }) => (
        <span className="flex flex-col whitespace-normal">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{name}</span>
            {takenDownAt && (
              <Chip color="danger" size="sm" variant="soft">
                Taken down
              </Chip>
            )}
          </span>
          <span className="on-card-hidden text-xs text-muted">
            {takenDownAt ? takedownReason : [venueName, city].filter(Boolean).join(', ')}
          </span>
        </span>
      ),
    },
    ...(showOrganization
      ? [
          {
            id: 'organization',
            card: 'meta' as const,
            header: 'Organisation',
            from: 'widest' as const,
            cell: ({ organizationId, organizationName }: PlatformEvent) => (
              <NextLink
                className="whitespace-normal hover:underline"
                href={`/platform/organizations/${organizationId}` as Route}
              >
                {organizationName}
              </NextLink>
            ),
          },
        ]
      : []),
    {
      id: 'status',
      card: 'state' as const,
      header: 'Status',
      from: 'wide',
      cell: ({ status }) => <span className="capitalize">{status.toLowerCase()}</span>,
    },
    {
      id: 'discovery',
      card: 'off' as const,
      header: 'Listing',
      cell: ({ discovery }) => (
        <Chip
          className="whitespace-nowrap"
          color={DISCOVERY_COLORS[discovery]}
          size="sm"
          variant="soft"
        >
          {DISCOVERY_LABELS[discovery]}
        </Chip>
      ),
    },
    {
      id: 'starts',
      card: 'meta' as const,
      header: 'Starts',
      from: 'roomy',
      cell: ({ when }) => <span className="whitespace-nowrap">{when}</span>,
    },
    {
      id: 'gross',
      card: 'amount' as const,
      header: 'Buyers paid',
      align: 'end',
      from: 'wide',
      cell: ({ gross }) => <span className="tabular-nums">{formatMoney(gross)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      isHeaderHidden: true,
      align: 'end',
      cell: (event) => <EventActions canAct={canAct} event={event} webUrl={webUrl} />,
    },
  ];
}

export type EventsTableProps = {
  page: Page<Dated<PlatformEvent>>;
  canAct: boolean;
  webUrl: string;
};

export function EventsTable({ page, canAct, webUrl }: EventsTableProps) {
  return (
    <DataGrid
      columns={eventColumns({ canAct, showOrganization: true, webUrl })}
      empty={<Empty icon={Calendar} title="No events match" />}
      getRowId={({ id }) => id}
      label="Events"
      page={page}
    />
  );
}
