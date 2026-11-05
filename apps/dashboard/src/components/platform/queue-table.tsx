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
import type { PlatformQueue } from '@ticketpulse/contracts';
import { formatCount } from '@ticketpulse/i18n';

import { RetryQueueButton } from './platform-actions';

const COUNT = 'text-end tabular-nums';

export type QueueTableProps = { queues: PlatformQueue[]; isAdmin: boolean };

/** Every queue with its timers and job counts. Only platform admins get Retry. */
export function QueueTable({ queues, isAdmin }: QueueTableProps) {
  return (
    <TableRoot>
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
                <TableCell className="font-mono">{queue.name}</TableCell>
                <TableCell className="text-muted">
                  {queue.repeatable.map(({ name, every }) => `${name} every ${every}`).join(', ') ||
                    'When asked'}
                </TableCell>
                <TableCell className={COUNT}>{formatCount(queue.waiting)}</TableCell>
                <TableCell className={COUNT}>{formatCount(queue.active)}</TableCell>
                <TableCell className={COUNT}>{formatCount(queue.delayed)}</TableCell>
                <TableCell className={`${COUNT} ${queue.failed > 0 ? 'text-danger' : ''}`}>
                  {formatCount(queue.failed)}
                </TableCell>
                <TableCell className="text-end">
                  {isAdmin && <RetryQueueButton failed={queue.failed} name={queue.name} />}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContent>
      </TableScrollContainer>
    </TableRoot>
  );
}
