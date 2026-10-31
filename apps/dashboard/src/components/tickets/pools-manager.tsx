'use client';

import {
  Button,
  EmptyStateRoot,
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
import type { PoolView } from '@ticketpulse/contracts';
import { useState } from 'react';

import { PoolDialog } from './pool-dialog';

export function PoolsManager({
  organizationId,
  eventId,
  pools,
  canEdit,
}: {
  organizationId: string;
  eventId: string;
  pools: PoolView[];
  canEdit: boolean;
}) {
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
            Add pool
          </Button>
        )}
      </div>

      {pools.length === 0 ? (
        <EmptyStateRoot className="flex flex-col items-center gap-1 rounded-3xl border border-separator px-6 py-10 text-center">
          <Heading level={3} className="text-base">
            No shared capacity yet
          </Heading>
          <Paragraph size="sm" className="text-muted">
            You only need this if several tickets draw on the same limit.
          </Paragraph>
        </EmptyStateRoot>
      ) : (
        <TableRoot>
          <TableScrollContainer>
            <TableContent aria-label="Capacity pools">
              <TableHeader>
                <TableColumn isRowHeader>Name</TableColumn>
                <TableColumn>Capacity</TableColumn>
                <TableColumn>Sold</TableColumn>
                <TableColumn>On hold</TableColumn>
                <TableColumn>Available</TableColumn>
                <TableColumn>Actions</TableColumn>
              </TableHeader>
              <TableBody>
                {pools.map((pool) => (
                  <TableRow key={pool.id} id={pool.id}>
                    <TableCell>{pool.name}</TableCell>
                    <TableCell>{pool.capacity}</TableCell>
                    <TableCell>{pool.sold}</TableCell>
                    <TableCell>{pool.held}</TableCell>
                    <TableCell>{pool.available}</TableCell>
                    <TableCell>
                      {canEdit && (
                        <Button
                          aria-label={`Edit ${pool.name}`}
                          size="sm"
                          variant="ghost"
                          onPress={() => {
                            setDialog({ pool });
                          }}
                        >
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
