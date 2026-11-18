'use client';

import { Chip, Paragraph, Table } from '@heroui/react';
import type { GuestImportPreview, GuestImportRow } from '@mela/contracts';
import { Breakable, StatusChip, type StatusTone } from '@mela/ui';
import { useTranslations } from 'next-intl';

const ROW_TONES: Record<GuestImportRow['status'], StatusTone> = {
  READY: 'live',
  DUPLICATE: 'neutral',
  ERROR: 'problem',
};

export type SummaryProps = { preview: GuestImportPreview };

export function Summary({ preview }: SummaryProps) {
  const t = useTranslations('guest.import');
  const short = preview.capacity.filter(({ needed, available }) => needed > available);

  return (
    <div className="flex flex-col gap-2" role="status">
      <div className="flex flex-wrap gap-2">
        <StatusChip tone="live">{t('ready', { count: preview.ready })}</StatusChip>
        <Chip size="sm" variant="soft">
          {t('duplicates', { count: preview.duplicates })}
        </Chip>
        <StatusChip tone={preview.errors > 0 ? 'problem' : 'neutral'}>
          {t('errors', { count: preview.errors })}
        </StatusChip>
      </div>
      {preview.capacity.map(({ ticketTypeId, ticketName, needed, available }) => (
        <Paragraph
          key={ticketTypeId}
          size="sm"
          className={needed > available ? 'text-danger' : 'text-muted'}
        >
          {t('capacity', { ticket: ticketName, needed, left: Math.max(available, 0) })}
        </Paragraph>
      ))}
      {short.length > 0 && (
        <Paragraph size="sm" className="text-danger">
          {t('noRoom')}
        </Paragraph>
      )}
      {preview.errors + preview.duplicates > 0 && preview.ready > 0 && short.length === 0 && (
        <Paragraph size="sm" className="text-muted">
          {t('onlyReady')}
        </Paragraph>
      )}
    </div>
  );
}

export type RowsProps = { rows: GuestImportRow[] };

export function Rows({ rows }: RowsProps) {
  const t = useTranslations('guest.import');

  return (
    <Table className="max-h-[50vh]">
      <Table.ScrollContainer className="overflow-auto">
        <Table.Content aria-label={t('rows')}>
          <Table.Header>
            <Table.Column className="sticky top-0 z-10 bg-surface-secondary">
              {t('line')}
            </Table.Column>
            <Table.Column isRowHeader className="sticky top-0 z-10 bg-surface-secondary">
              {t('guest')}
            </Table.Column>
            <Table.Column className="sticky top-0 z-10 bg-surface-secondary">
              {t('ticket')}
            </Table.Column>
            <Table.Column className="sticky top-0 z-10 bg-surface-secondary">
              {t('status')}
            </Table.Column>
          </Table.Header>
          <Table.Body>
            {rows.map((row) => (
              <Table.Row key={row.line} id={String(row.line)}>
                <Table.Cell className="tabular-nums text-muted">{row.line}</Table.Cell>
                <Table.Cell>
                  <span className="font-medium">
                    {`${row.firstName} ${row.lastName}`.trim() || t('noName')}
                  </span>
                  {row.email && (
                    <Breakable className="block text-xs text-muted" value={row.email} />
                  )}
                  {row.note && <span className="block text-xs text-muted">{row.note}</span>}
                </Table.Cell>
                <Table.Cell>
                  <span className="whitespace-normal">
                    {row.quantity} × {row.ticketName || '—'}
                  </span>
                </Table.Cell>
                <Table.Cell>
                  <StatusChip tone={ROW_TONES[row.status]}>
                    {t(`rowStatus.${row.status}`)}
                  </StatusChip>
                  {row.problems.map((text) => (
                    <span key={text} className="block text-xs whitespace-normal text-muted">
                      {text}
                    </span>
                  ))}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
