'use client';

import { Chip, Paragraph, Table } from '@heroui/react';
import type { GuestImportPreview, GuestImportRow } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { Breakable } from '@mela/ui';

const ROW_STATUS: Record<
  GuestImportRow['status'],
  { label: string; color: 'success' | 'default' | 'danger' }
> = {
  READY: { label: 'Ready', color: 'success' },
  DUPLICATE: { label: 'Skipped', color: 'default' },
  ERROR: { label: 'Problem', color: 'danger' },
};

export const plural = (count: number, one: string, many: string) =>
  `${formatCount(count)} ${count === 1 ? one : many}`;

export type SummaryProps = { preview: GuestImportPreview };

export function Summary({ preview }: SummaryProps) {
  const short = preview.capacity.filter(({ needed, available }) => needed > available);

  return (
    <div className="flex flex-col gap-2" role="status">
      <div className="flex flex-wrap gap-2">
        <Chip color="success" size="sm" variant="soft">
          {plural(preview.ready, 'guest ready', 'guests ready')}
        </Chip>
        <Chip size="sm" variant="soft">
          {plural(preview.duplicates, 'already listed', 'already listed')}
        </Chip>
        <Chip color={preview.errors > 0 ? 'danger' : 'default'} size="sm" variant="soft">
          {plural(preview.errors, 'row with a problem', 'rows with problems')}
        </Chip>
      </div>
      {preview.capacity.map(({ ticketTypeId, ticketName, needed, available }) => (
        <Paragraph
          key={ticketTypeId}
          size="sm"
          className={needed > available ? 'text-danger' : 'text-muted'}
        >
          {ticketName}: {plural(needed, 'place', 'places')} needed,{' '}
          {formatCount(Math.max(available, 0))} left.
        </Paragraph>
      ))}
      {short.length > 0 && (
        <Paragraph size="sm" className="text-danger">
          Nothing is added until every ticket has room. Raise its capacity, or take rows out.
        </Paragraph>
      )}
      {preview.errors + preview.duplicates > 0 && preview.ready > 0 && short.length === 0 && (
        <Paragraph size="sm" className="text-muted">
          Only ready rows are added. Fix the rest in your file and upload it again: anyone already
          added is skipped.
        </Paragraph>
      )}
    </div>
  );
}

export type RowsProps = { rows: GuestImportRow[] };

export function Rows({ rows }: RowsProps) {
  return (
    <Table className="max-h-[50vh]">
      <Table.ScrollContainer className="overflow-auto">
        <Table.Content aria-label="Rows in the file">
          <Table.Header>
            <Table.Column className="sticky top-0 z-10 bg-surface-secondary">Line</Table.Column>
            <Table.Column isRowHeader className="sticky top-0 z-10 bg-surface-secondary">
              Guest
            </Table.Column>
            <Table.Column className="sticky top-0 z-10 bg-surface-secondary">Ticket</Table.Column>
            <Table.Column className="sticky top-0 z-10 bg-surface-secondary">Status</Table.Column>
          </Table.Header>
          <Table.Body>
            {rows.map((row) => (
              <Table.Row key={row.line} id={String(row.line)}>
                <Table.Cell className="tabular-nums text-muted">{row.line}</Table.Cell>
                <Table.Cell>
                  <span className="font-medium">
                    {`${row.firstName} ${row.lastName}`.trim() || 'No name'}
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
                  <Chip color={ROW_STATUS[row.status].color} size="sm" variant="soft">
                    {ROW_STATUS[row.status].label}
                  </Chip>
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
