'use client';

import { ClockArrowRotateLeft } from '@gravity-ui/icons';
import type { AuditEntry, Page } from '@mela/contracts';
import { describeAuditEntry } from '@mela/i18n';
import { Breakable, EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

/** Formatted on the server, because browsers name timezones differently. */
export type AuditRow = AuditEntry & { when: string };

type AuditWords = ReturnType<typeof useTranslations<'audit'>>;
type RoleWords = ReturnType<typeof useTranslations<'roles'>>;

const columns = (t: AuditWords, roles: RoleWords): DataColumn<AuditRow>[] => [
  {
    id: 'what',
    header: t('column.what'),
    isRowHeader: true,
    cell: (entry) => (
      <span className="block whitespace-normal">{describeAuditEntry(entry, { t, roles })}</span>
    ),
  },
  {
    id: 'who',
    header: t('column.who'),
    cell: ({ actorName, actorEmail, ip }) => (
      <>
        {actorName}
        <Breakable
          className="block text-xs text-muted"
          value={actorEmail + (ip ? ` · ${ip}` : '')}
        />
      </>
    ),
  },
  {
    id: 'when',
    header: t('column.when'),
    from: 'roomy',
    cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
  },
];

export type AuditLogTableProps = { page: Page<AuditRow>; isFiltered: boolean };

export function AuditLogTable({ page, isFiltered }: AuditLogTableProps) {
  const t = useTranslations('audit');
  const roles = useTranslations('roles');

  return (
    <DataGrid
      columns={columns(t, roles)}
      empty={
        <EmptyState isPlain icon={ClockArrowRotateLeft} size="sm" title={t('empty.title')}>
          {isFiltered ? t('empty.filtered') : t('empty.none')}
        </EmptyState>
      }
      getRowId={({ id }) => id}
      label={t('title')}
      page={page}
    />
  );
}
