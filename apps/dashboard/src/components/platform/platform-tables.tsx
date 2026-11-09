'use client';

import { Briefcase, Calendar, ClockArrowRotateLeft, Persons, Receipt } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import type {
  Page,
  PlatformAuditEntry,
  PlatformEvent,
  PlatformOrder,
  PlatformOrganization,
  PlatformUser,
} from '@mela/contracts';
import { ORDER_STATUS_LABELS, PLATFORM_ROLE_LABELS } from '@mela/contracts';
import { formatCount, formatMoney } from '@mela/i18n';
import { Breakable, EmptyState } from '@mela/ui';
import type { Route } from 'next';
import NextLink from 'next/link';

import { ORDER_STATUS_COLORS } from '../../lib/labels/order-labels';
import {
  DISCOVERY_COLORS,
  DISCOVERY_LABELS,
  PAYOUT_COLORS,
  PAYOUT_LABELS,
  PLATFORM_ACTION_LABELS,
} from '../../lib/labels/platform-labels';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { EventActions } from './platform-actions';

/** Times are formatted on the server, because Node and browsers name time zones differently. */
type Dated<Row> = Row & { when: string };

const LINK = 'font-medium hover:underline';

export type EmptyProps = { icon: typeof Briefcase; title: string };

function Empty({ icon, title }: EmptyProps) {
  return (
    <EmptyState isPlain icon={icon} size="sm" title={title}>
      Try another search, or clear the filters.
    </EmptyState>
  );
}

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
        <span>{formatMoney(gross)}</span>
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
    cell: ({ platformFee }) => <span className="tabular-nums">{formatMoney(platformFee)}</span>,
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

export type UsersTableProps = { page: Page<Dated<PlatformUser>> };

export function UsersTable({ page }: UsersTableProps) {
  const columns: DataColumn<Dated<PlatformUser>>[] = [
    {
      id: 'name',
      header: 'Person',
      isRowHeader: true,
      cell: ({ id, name, email, platformRole, disabledAt }) => (
        <span className="flex flex-col whitespace-normal">
          <span className="flex flex-wrap items-center gap-2">
            <NextLink className={LINK} href={`/platform/users/${id}` as Route}>
              {name}
            </NextLink>
            {platformRole && (
              <Chip color="accent" size="sm" variant="soft">
                {PLATFORM_ROLE_LABELS[platformRole]}
              </Chip>
            )}
            {disabledAt && (
              <Chip color="danger" size="sm" variant="soft">
                Disabled
              </Chip>
            )}
          </span>
          <Breakable className="on-card-hidden text-xs text-muted" value={email} />
        </span>
      ),
    },
    {
      id: 'methods',
      card: 'meta',
      header: 'Signs in with',
      from: 'wide',
      cell: ({ signInMethods, twoFactorEnabled }) => (
        <span className="flex flex-col">
          <span className="capitalize">{signInMethods.join(', ') || 'Nothing yet'}</span>
          <span className="on-card-hidden text-xs text-muted">
            {twoFactorEnabled ? 'Two-step on' : 'Two-step off'}
          </span>
        </span>
      ),
    },
    {
      id: 'organizations',
      card: 'meta',
      header: 'Organisations',
      align: 'end',
      from: 'roomy',
      cell: ({ organizations }) => (
        <span className="tabular-nums">{formatCount(organizations)}</span>
      ),
    },
    {
      id: 'joined',
      card: 'meta',
      header: 'Last sign-in',
      from: 'widest',
      cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
    },
  ];

  return (
    <DataGrid
      columns={columns}
      empty={<Empty icon={Persons} title="Nobody matches" />}
      getRowId={({ id }) => id}
      label="People"
      page={page}
      rowHref={({ id }) => `/platform/users/${id}`}
    />
  );
}

export type OrdersTableProps = { page: Page<Dated<PlatformOrder>> };

export function OrdersTable({ page }: OrdersTableProps) {
  const columns: DataColumn<Dated<PlatformOrder>>[] = [
    {
      id: 'code',
      /*
       * Off the card. A ledger line holds about two pieces before it wraps, and on a console
       * that spans every organiser the event an order belongs to is worth more than its code --
       * which is what the search box above is for, and which the row still carries as its link.
       */
      card: 'off',
      header: 'Order',
      isRowHeader: true,
      cell: ({ code, kind }) => (
        <span className="flex items-center gap-2">
          <span className="font-mono font-medium">{code}</span>
          {kind === 'GUEST' && (
            <Chip size="sm" variant="soft">
              Guest
            </Chip>
          )}
        </span>
      ),
    },
    {
      id: 'buyer',
      card: 'title',
      header: 'Buyer',
      cell: ({ buyerName, buyerEmail }) => (
        <span className="flex flex-col whitespace-normal">
          <span>{buyerName}</span>
          <Breakable className="on-card-hidden text-xs text-muted" value={buyerEmail} />
        </span>
      ),
    },
    {
      id: 'event',
      card: 'meta',
      header: 'Event',
      from: 'wide',
      cell: ({ eventName, organizationId, organizationName }) => (
        <span className="flex flex-col whitespace-normal">
          <span>{eventName}</span>
          <NextLink
            className="on-card-hidden text-xs text-muted hover:underline"
            href={`/platform/organizations/${organizationId}` as Route}
          >
            {organizationName}
          </NextLink>
        </span>
      ),
    },
    {
      id: 'total',
      card: 'amount',
      header: 'Total',
      align: 'end',
      cell: ({ total, platformFee }) => (
        <span className="flex flex-col items-end tabular-nums">
          <span>{formatMoney(total)}</span>
          <span className="on-card-hidden text-xs text-muted">{formatMoney(platformFee)} fee</span>
        </span>
      ),
    },
    {
      id: 'status',
      card: 'state',
      header: 'Status',
      from: 'roomy',
      cell: ({ status }) => (
        <Chip color={ORDER_STATUS_COLORS[status]} size="sm" variant="soft">
          {ORDER_STATUS_LABELS[status]}
        </Chip>
      ),
    },
    {
      id: 'stripe',
      card: 'off',
      header: 'Stripe payment',
      from: 'widest',
      cell: ({ stripePaymentIntentId }) =>
        stripePaymentIntentId ? (
          <Breakable className="font-mono text-xs" value={stripePaymentIntentId} />
        ) : (
          <span className="text-muted">Free</span>
        ),
    },
    {
      id: 'paid',
      card: 'meta',
      header: 'Paid',
      from: 'widest',
      cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
    },
  ];

  return (
    <DataGrid
      columns={columns}
      empty={<Empty icon={Receipt} title="No orders match" />}
      getRowId={({ id }) => id}
      label="Orders"
      page={page}
    />
  );
}

export type AuditTableProps = { page: Page<Dated<PlatformAuditEntry>> };

export function AuditTable({ page }: AuditTableProps) {
  const columns: DataColumn<Dated<PlatformAuditEntry>>[] = [
    {
      id: 'what',
      header: 'What happened',
      isRowHeader: true,
      cell: (entry) => <AuditSentence entry={entry} />,
    },
    {
      id: 'who',
      header: 'Who',
      from: 'wide',
      cell: ({ actorName, actorEmail }) => (
        <span className="flex flex-col whitespace-normal">
          <span>{actorName}</span>
          <Breakable className="on-card-hidden text-xs text-muted" value={actorEmail} />
        </span>
      ),
    },
    {
      id: 'when',
      header: 'When',
      from: 'roomy',
      cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
    },
  ];

  return (
    <DataGrid
      columns={columns}
      empty={<Empty icon={ClockArrowRotateLeft} title="Nothing matches" />}
      getRowId={({ id }) => id}
      label="Platform log"
      page={page}
    />
  );
}

export type AuditSentenceProps = { entry: PlatformAuditEntry };

/** "Suspended Riverside Events", with the reason and any details under it. */
export function AuditSentence({ entry }: AuditSentenceProps) {
  const href =
    entry.targetType === 'ORGANIZATION'
      ? `/platform/organizations/${entry.targetId}`
      : entry.targetType === 'USER'
        ? `/platform/users/${entry.targetId}`
        : null;
  const details = Object.entries(entry.details ?? {}).filter(([key]) => key !== 'organizationId');

  return (
    <span className="flex flex-col whitespace-normal">
      <span>
        {PLATFORM_ACTION_LABELS[entry.action]}{' '}
        {href ? (
          <NextLink className={LINK} href={href as Route}>
            {entry.targetLabel}
          </NextLink>
        ) : (
          <span className="font-medium">{entry.targetLabel}</span>
        )}
      </span>
      {entry.reason && <span className="text-sm text-muted">“{entry.reason}”</span>}
      {details.length > 0 && (
        <span className="on-card-hidden text-xs text-muted">
          {details.map(([key, value]) => `${humanize(key)}: ${value}`).join(' · ')}
        </span>
      )}
    </span>
  );
}

function humanize(key: string): string {
  const words = key.replace(/([A-Z])/g, ' $1').toLowerCase();

  return words.charAt(0).toUpperCase() + words.slice(1);
}
