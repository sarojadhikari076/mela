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
import type { AuditEntry } from '@ticketpulse/contracts';

import { describeAuditEntry } from '../lib/audit-labels';

/** Formatted on the server, because browsers name timezones differently. */
export type AuditRow = AuditEntry & { when: string };

export function AuditLogTable({ entries }: { entries: AuditRow[] }) {
  return (
    <TableRoot>
      <TableScrollContainer>
        <TableContent aria-label="Audit log">
          <TableHeader>
            <TableColumn isRowHeader>What happened</TableColumn>
            <TableColumn>Who</TableColumn>
            <TableColumn className="hidden sm:table-cell">When</TableColumn>
          </TableHeader>
          <TableBody>
            {entries.map((entry) => (
              <TableRow key={entry.id} id={entry.id}>
                <TableCell className="whitespace-normal">
                  {describeAuditEntry(entry)}
                  <span className="block text-xs text-muted sm:hidden">{entry.when}</span>
                </TableCell>
                <TableCell>
                  {entry.actorName}
                  <span className="block text-xs break-all text-muted">
                    {entry.actorEmail}
                    {entry.ip && ` · ${entry.ip}`}
                  </span>
                </TableCell>
                <TableCell className="hidden whitespace-nowrap text-muted sm:table-cell">
                  {entry.when}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContent>
      </TableScrollContainer>
    </TableRoot>
  );
}
