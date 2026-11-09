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
import type { PlatformQueue } from '@mela/contracts';
import { formatCount } from '@mela/i18n';

import { RetryQueueButton } from './platform-actions';

const COUNT = 'text-end tabular-nums';

export type QueueTableProps = { queues: PlatformQueue[]; isAdmin: boolean };

/**
 * Every queue with its timers and job counts. Only platform admins get Retry.
 *
 * Seven columns, so it opts into the ledger line the same way a `DataGrid` does -- `data-cards`
 * and `@container/grid` on the root, a `data-card` slot on each cell. On a phone a queue is its
 * name, how often it runs, and whether anything has failed; the three counts that are zero
 * almost always stay in the table (`globals.css`, and doc 04's "Layout across devices").
 */
export function QueueTable({ queues, isAdmin }: QueueTableProps) {
  return (
    <TableRoot data-cards className="@container/grid">
      <TableScrollContainer>
        <TableContent aria-label="Background queues">
          <TableHeader>
            <TableColumn isRowHeader>Queue</TableColumn>
            <TableColumn>Runs</TableColumn>
            <TableColumn className="text-end">Waiting</TableColumn>
            <TableColumn className="text-end">Active</TableColumn>
            <TableColumn className="text-end">Delayed</TableColumn>
            <TableColumn className="text-end">Failed</TableColumn>
            <TableColumn className="text-end">
              <span className="sr-only">Actions</span>
            </TableColumn>
          </TableHeader>
          <TableBody>
            {queues.map((queue) => (
              <TableRow key={queue.name} id={queue.name}>
                <TableCell className="font-mono" data-card="title">
                  <span className="cell-value">{queue.name}</span>
                </TableCell>
                <TableCell className="text-muted" data-card="meta">
                  <span className="cell-value">
                    {queue.repeatable
                      .map(({ name, every }) => `${name} every ${every}`)
                      .join(', ') || 'When asked'}
                  </span>
                </TableCell>
                <TableCell className={COUNT} data-card="meta">
                  <span className="cell-value">
                    {formatCount(queue.waiting)}
                    <span className="on-card-only"> waiting</span>
                  </span>
                </TableCell>
                <TableCell className={COUNT} data-card="off">
                  {formatCount(queue.active)}
                </TableCell>
                <TableCell className={COUNT} data-card="off">
                  {formatCount(queue.delayed)}
                </TableCell>
                <TableCell
                  className={`${COUNT} ${queue.failed > 0 ? 'text-danger' : ''}`}
                  data-card="state"
                >
                  <span className="cell-value">
                    {formatCount(queue.failed)}
                    <span className="on-card-only"> failed</span>
                  </span>
                </TableCell>
                <TableCell className="text-end" data-card="actions">
                  <span className="cell-value">
                    {isAdmin && <RetryQueueButton failed={queue.failed} name={queue.name} />}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContent>
      </TableScrollContainer>
    </TableRoot>
  );
}
