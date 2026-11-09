'use client';

import { Pencil, Plus } from '@gravity-ui/icons';
import {
  Button,
  Heading,
  Paragraph,
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
} from '@heroui/react';
import type { PoolView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import { useState } from 'react';

import { PoolDialog } from './pool-dialog';

const NUMBER = 'text-end tabular-nums';

export type PoolsManagerProps = {
  organizationId: string;
  eventId: string;
  pools: PoolView[];
  canEdit: boolean;
};

export function PoolsManager({ organizationId, eventId, pools, canEdit }: PoolsManagerProps) {
  const [dialog, setDialog] = useState<{ pool?: PoolView } | null>(null);

  return (
    <section aria-label="Shared capacity" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Heading level={2} className="text-lg">
            Shared capacity
          </Heading>
          <Paragraph size="sm" className="text-muted">
            For limits several tickets share, like the site licence or a camping field. A ticket can
            also have its own limit, which you set on the ticket.
          </Paragraph>
        </div>
        {canEdit && (
          <Button
            variant="secondary"
            onPress={() => {
              setDialog({});
            }}
          >
            <Plus aria-hidden />
            Add pool
          </Button>
        )}
      </div>

      {pools.length === 0 ? (
        <EmptyState headingLevel="h3" title="No shared capacity yet">
          You only need this if several tickets draw on the same limit.
        </EmptyState>
      ) : (
        // Six numeric columns do not fit a phone, and scrolling sideways to read a figure is not
        // reading it. Same opt-in as `DataGrid`: `@container/grid` plus `data-cards`, and a
        // `data-label` per cell for the card to name its lines with. Doc 04, "Layout across
        // devices".
        <TableRoot data-cards className="@container/grid">
          <TableScrollContainer>
            <TableContent aria-label="Capacity pools">
              <TableHeader>
                <TableColumn isRowHeader>Name</TableColumn>
                <TableColumn className="text-end">Capacity</TableColumn>
                <TableColumn className="text-end">Sold</TableColumn>
                <TableColumn className="text-end">On hold</TableColumn>
                <TableColumn className="text-end">Available</TableColumn>
                <TableColumn className="text-end">Actions</TableColumn>
              </TableHeader>
              <TableBody>
                {pools.map((pool) => (
                  <TableRow key={pool.id} id={pool.id}>
                    <TableCell data-label="">{pool.name}</TableCell>
                    <TableCell className={NUMBER} data-label="Capacity">
                      {formatCount(pool.capacity)}
                    </TableCell>
                    <TableCell className={NUMBER} data-label="Sold">
                      {formatCount(pool.sold)}
                    </TableCell>
                    <TableCell className={NUMBER} data-label="On hold">
                      {formatCount(pool.held)}
                    </TableCell>
                    <TableCell className={NUMBER} data-label="Available">
                      {formatCount(pool.available)}
                    </TableCell>
                    <TableCell className="text-end" data-label="">
                      {canEdit && (
                        <Button
                          aria-label={`Edit ${pool.name}`}
                          size="sm"
                          variant="ghost"
                          onPress={() => {
                            setDialog({ pool });
                          }}
                        >
                          <Pencil aria-hidden />
                          Edit
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </TableContent>
          </TableScrollContainer>
        </TableRoot>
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
    </section>
  );
}
