'use client';

import { Layers, Pencil, Plus } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { Page, PoolView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import { useState } from 'react';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { ListPage } from '../../shared/data/list-page';
import { ListScope } from '../../shared/data/list-scope';
import { ListToolbar } from '../../shared/data/list-toolbar';
import { SectionHeader } from '../../shared/section-header';

import { PoolDialog } from './pool-dialog';

const DESCRIPTION =
  'For limits several tickets share, like the site licence or a camping field. A ticket can also have its own limit, which you set on the ticket.';

/** What a capacity list is opened to answer, so it is the filter it offers. */
const STATE_FILTER = {
  param: 'state',
  label: 'Filter by what is left',
  allLabel: 'Anything left',
  options: [
    { value: 'available', label: 'Has space' },
    { value: 'soldout', label: 'Nothing left' },
  ],
};

const NUMBER = 'tabular-nums';

export type PoolColumnsArgs = { canEdit: boolean; onEdit: (pool: PoolView) => void };

/** Five short numbers and a name. Lifted out so the component is the page and not the table. */
function poolColumns({ canEdit, onEdit }: PoolColumnsArgs): DataColumn<PoolView>[] {
  return [
    {
      id: 'name',
      header: 'Name',
      isRowHeader: true,
      allowsSorting: true,
      cell: ({ name }) => <span className="font-medium">{name}</span>,
    },
    {
      id: 'capacity',
      card: 'meta',
      header: 'Capacity',
      align: 'end',
      allowsSorting: true,
      cell: ({ capacity }) => (
        <span className={NUMBER}>
          {formatCount(capacity)}
          <span className="on-card-only"> in all</span>
        </span>
      ),
    },
    {
      id: 'sold',
      card: 'meta',
      header: 'Sold',
      align: 'end',
      allowsSorting: true,
      cell: ({ sold }) => (
        <span className={NUMBER}>
          {formatCount(sold)}
          <span className="on-card-only"> sold</span>
        </span>
      ),
    },
    {
      id: 'held',
      card: 'off',
      header: 'On hold',
      align: 'end',
      allowsSorting: true,
      // Five short numbers fit where a buyer's name and address did not, so only the one that is
      // usually zero waits for room.
      from: 'wide',
      cell: ({ held }) => <span className={NUMBER}>{formatCount(held)}</span>,
    },
    {
      id: 'available',
      card: 'amount',
      header: 'Available',
      align: 'end',
      allowsSorting: true,
      cell: ({ available }) => (
        <span className={`${NUMBER} font-medium`}>
          {formatCount(available)}
          <span className="on-card-only"> left</span>
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      isHeaderHidden: true,
      align: 'end',
      cell: (pool) =>
        canEdit && (
          <Button
            aria-label={`Edit ${pool.name}`}
            isIconOnly
            size="sm"
            variant="ghost"
            onPress={() => {
              onEdit(pool);
            }}
          >
            <Pencil aria-hidden />
          </Button>
        ),
    },
  ];
}

export type PoolsManagerProps = {
  organizationId: string;
  eventId: string;
  page: Page<PoolView>;
  /** Pools exist but the address narrowed them away, which is a different page to no pools. */
  isFiltered: boolean;
  canEdit: boolean;
};

export function PoolsManager({
  organizationId,
  eventId,
  page,
  isFiltered,
  canEdit,
}: PoolsManagerProps) {
  const [dialog, setDialog] = useState<{ pool?: PoolView } | null>(null);

  const addPool = canEdit && (
    <Button
      variant="secondary"
      onPress={() => {
        setDialog({});
      }}
    >
      <Plus aria-hidden />
      Add pool
    </Button>
  );

  const columns = poolColumns({
    canEdit,
    onEdit: (pool) => {
      setDialog({ pool });
    },
  });

  return (
    <ListPage aria-label="Shared capacity">
      {/*
        The description is what tells an organiser what a pool even is, so it stays on the page
        and not only in the empty state. The action sits beside the title, which is the one
        header shape the dashboard has (`SectionHeader`).
      */}
      <SectionHeader action={addPool} description={DESCRIPTION} title="Shared capacity" />

      {/*
        The empty state carries no button of its own: the header's is a few pixels above it, and
        two "Add pool" buttons one over the other is worse than one in the place it always is.
      */}
      {page.total === 0 && !isFiltered ? (
        <EmptyState headingLevel="h3" icon={Layers} size="lg" title="No shared capacity yet">
          You only need this if several tickets draw on the same limit.
        </EmptyState>
      ) : (
        <ListScope>
          <ListToolbar filters={[STATE_FILTER]} searchLabel="Search capacity" />
          <DataGrid
            columns={columns}
            defaultSort={{ column: 'name', direction: 'asc' }}
            empty={
              <EmptyState isPlain icon={Layers} size="sm" title="No capacity matches">
                Try another search, or choose Anything left.
              </EmptyState>
            }
            getRowId={({ id }) => id}
            label="Capacity pools"
            page={page}
            {...(canEdit && {
              onRowAction: (pool: PoolView) => {
                setDialog({ pool });
              },
            })}
          />
        </ListScope>
      )}

      {dialog && (
        <PoolDialog
          organizationId={organizationId}
          eventId={eventId}
          pool={dialog.pool}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
    </ListPage>
  );
}
