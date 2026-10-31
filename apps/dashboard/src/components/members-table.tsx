'use client';

import {
  Chip,
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
} from '@heroui/react';
import type { Member } from '@ticketpulse/contracts';

import { ROLE_LABELS } from '../lib/roles';

export function MembersTable({ members }: { members: Member[] }) {
  return (
    <TableRoot>
      <TableScrollContainer>
        <TableContent aria-label="Team members">
          <TableHeader>
            <TableColumn isRowHeader>Name</TableColumn>
            <TableColumn>Email</TableColumn>
            <TableColumn>Role</TableColumn>
          </TableHeader>
          <TableBody>
            {members.map(({ id, name, email, role }) => (
              <TableRow key={id} id={id}>
                <TableCell>{name}</TableCell>
                <TableCell>{email}</TableCell>
                <TableCell>
                  <Chip size="sm">{ROLE_LABELS[role]}</Chip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContent>
      </TableScrollContainer>
    </TableRoot>
  );
}
