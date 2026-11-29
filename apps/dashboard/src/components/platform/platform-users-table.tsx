'use client';

import { Persons } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import type { Page, PlatformUser } from '@mela/contracts';
import { PLATFORM_ROLE_LABELS } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { Breakable, StatusChip } from '@mela/ui';
import type { Route } from 'next';
import NextLink from 'next/link';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { Empty, LINK, type Dated } from './platform-table-parts';

export type UsersTableProps = { page: Page<Dated<PlatformUser>> };

export function UsersTable({ page }: UsersTableProps) {
  const columns: DataColumn<Dated<PlatformUser>>[] = [
    {
      id: 'name',
      header: 'Person',
      isRowHeader: true,
      cell: ({ id, name, email, platformRole, disabledAt }) => (
        <span className="cell-stack whitespace-normal">
          <span className="flex flex-wrap items-center gap-2">
            <NextLink className={LINK} href={`/platform/users/${id}` as Route}>
              {name}
            </NextLink>
            {platformRole && (
              <Chip size="sm" variant="soft">
                {PLATFORM_ROLE_LABELS[platformRole]}
              </Chip>
            )}
            {disabledAt && <StatusChip tone="problem">Disabled</StatusChip>}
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
        <span className="cell-stack">
          {/* Everyone signs in by a code (ADR 0015); Google and Apple are what they have joined. */}
          <span className="capitalize">{['code', ...signInMethods].join(', ')}</span>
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
