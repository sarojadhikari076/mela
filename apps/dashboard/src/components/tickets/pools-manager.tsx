'use client';

import { Layers, Pencil, Plus } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { Page, PoolView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { EmptyState, IconButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { ListPage } from '../../shared/data/list-page';
import { ListScope } from '../../shared/data/list-scope';
import { ListToolbar } from '../../shared/data/list-toolbar';
import { SectionHeader } from '../../shared/section-header';

import { PoolDialog } from './pool-dialog';

type CapacityWords = ReturnType<typeof useTranslations<'capacity'>>;

/** What a capacity list is opened to answer, so it is the filter it offers. */
function stateFilter(t: CapacityWords) {
  return {
    param: 'state',
    label: t('filter'),
    allLabel: t('anything'),
    options: [
      { value: 'available', label: t('hasSpace') },
      { value: 'soldout', label: t('nothingLeft') },
    ],
  };
}

const NUMBER = 'tabular-nums';

export type PoolColumnsArgs = {
  canEdit: boolean;
  onEdit: (pool: PoolView) => void;
  t: CapacityWords;
};

/** Five short numbers and a name. Lifted out so the component is the page and not the table. */
function poolColumns({ canEdit, onEdit, t }: PoolColumnsArgs): DataColumn<PoolView>[] {
  return [
    {
      id: 'name',
      header: t('columns.name'),
      isRowHeader: true,
      allowsSorting: true,
      cell: ({ name }) => <span className="font-medium">{name}</span>,
    },
    {
      id: 'capacity',
      card: 'meta',
      header: t('columns.capacity'),
      align: 'end',
      allowsSorting: true,
      cell: ({ capacity }) => (
        <span className={NUMBER}>
          {formatCount(capacity)}
          <span className="on-card-only">{t('inAll')}</span>
        </span>
      ),
    },
    {
      id: 'sold',
      card: 'meta',
      header: t('columns.sold'),
      align: 'end',
      allowsSorting: true,
      cell: ({ sold }) => (
        <span className={NUMBER}>
          {formatCount(sold)}
          <span className="on-card-only">{t('soldSuffix')}</span>
        </span>
      ),
    },
    {
      id: 'held',
      card: 'off',
      header: t('columns.held'),
      align: 'end',
      allowsSorting: true,
      // Five short numbers fit where a buyer's name and address do not, so only the one that is
      // usually zero waits for room.
      from: 'wide',
      cell: ({ held }) => <span className={NUMBER}>{formatCount(held)}</span>,
    },
    {
      id: 'available',
      card: 'amount',
      header: t('columns.available'),
      align: 'end',
      allowsSorting: true,
      cell: ({ available }) => (
        <span className={`${NUMBER} font-medium`}>
          {formatCount(available)}
          <span className="on-card-only">{t('leftSuffix')}</span>
        </span>
      ),
    },
    {
      id: 'actions',
      header: t('columns.actions'),
      isHeaderHidden: true,
      align: 'end',
      cell: (pool) =>
        canEdit && (
          <IconButton
            icon={Pencil}
            label={t('edit', { name: pool.name })}
            size="sm"
            variant="ghost"
            onPress={() => {
              onEdit(pool);
            }}
          />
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
  const t = useTranslations('capacity');

  const addPool = canEdit && (
    <Button
      variant="secondary"
      onPress={() => {
        setDialog({});
      }}
    >
      <Plus aria-hidden />
      {t('addPool')}
    </Button>
  );

  const columns = poolColumns({
    canEdit,
    onEdit: (pool) => {
      setDialog({ pool });
    },
    t,
  });

  return (
    <ListPage aria-label={t('region')}>
      {/*
        The description is what tells an organiser what a pool even is, so it stays on the page
        and not only in the empty state. The action sits beside the title, which is the one
        header shape the dashboard has (`SectionHeader`).
      */}
      <SectionHeader action={addPool} description={t('description')} title={t('title')} />

      {/*
        The empty state carries no button of its own: the header's is a few pixels above it, and
        two "Add pool" buttons one over the other is worse than one in the place it always is.
      */}
      {page.total === 0 && !isFiltered ? (
        <EmptyState headingLevel="h3" icon={Layers} size="lg" title={t('empty')}>
          {t('emptyHint')}
        </EmptyState>
      ) : (
        <ListScope>
          <ListToolbar filters={[stateFilter(t)]} searchLabel={t('search')} />
          <DataGrid
            columns={columns}
            defaultSort={{ column: 'name', direction: 'asc' }}
            empty={
              <EmptyState isPlain icon={Layers} size="sm" title={t('noPoolsMatch')}>
                {t('noPoolsMatchHint')}
              </EmptyState>
            }
            getRowId={({ id }) => id}
            label={t('poolsLabel')}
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
