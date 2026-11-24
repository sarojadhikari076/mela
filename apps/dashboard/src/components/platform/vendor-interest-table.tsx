'use client';

import { Shapes4 } from '@gravity-ui/icons';
import type { Page, PlatformVendorInterest } from '@mela/contracts';
import { StatusChip } from '@mela/ui';

import { VENDOR_AREA_LABELS, VENDOR_CATEGORY_LABELS } from '../../lib/labels/platform-labels';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { Empty, LINK, type Dated } from './platform-table-parts';

/** A vendor's row: `when` is the day they first joined, formatted on the server. */
export type VendorInterestTableProps = { page: Page<Dated<PlatformVendorInterest>> };

/** Where they are: a Valley district, or the town they named outside it. */
const placeOf = ({ area, town }: PlatformVendorInterest) =>
  area === 'ELSEWHERE' ? town : VENDOR_AREA_LABELS[area];

/**
 * The vendor waitlist (decision 1104): who to call, what they offer and where, and their work.
 * Five columns, each holding one thing a caller reads across; the names and numbers that must stay
 * whole don't wrap, and what they offer may, under its place.
 */
export function VendorInterestTable({ page }: VendorInterestTableProps) {
  const columns: DataColumn<Dated<PlatformVendorInterest>>[] = [
    {
      id: 'vendor',
      header: 'Vendor',
      isRowHeader: true,
      cell: ({ name, business, source }) => (
        <span className="cell-stack">
          <span className="flex items-center gap-2 font-medium whitespace-nowrap">
            {business === '' ? name : business}
            {source === 'VISIT' && <StatusChip tone="neutral">Visit</StatusChip>}
          </span>
          {business !== '' && <span className="text-xs whitespace-nowrap text-muted">{name}</span>}
        </span>
      ),
    },
    {
      id: 'offers',
      card: 'meta',
      header: 'Offers',
      cell: (row) => (
        <span className="cell-stack min-w-48 whitespace-normal">
          <span>
            {row.categories.map((category) => VENDOR_CATEGORY_LABELS[category]).join(' · ')}
          </span>
          <span className="text-xs text-muted">{placeOf(row)}</span>
        </span>
      ),
    },
    {
      id: 'call',
      card: 'meta',
      header: 'Call',
      cell: ({ phone }) => (
        <a className={`${LINK} whitespace-nowrap tabular-nums`} href={`tel:${phone}`}>
          {phone}
        </a>
      ),
    },
    {
      id: 'work',
      card: 'meta',
      header: 'Their work',
      from: 'wide',
      cell: ({ link }) =>
        link === '' ? (
          <span className="text-muted">—</span>
        ) : (
          <a
            className={`${LINK} whitespace-nowrap`}
            href={link}
            rel="noopener noreferrer nofollow"
            target="_blank"
          >
            {new URL(link).hostname.replace(/^www\./, '')}
          </a>
        ),
    },
    {
      id: 'joined',
      card: 'meta',
      header: 'Joined',
      cell: ({ when }) => <span className="whitespace-nowrap tabular-nums">{when}</span>,
    },
  ];

  return (
    <DataGrid
      columns={columns}
      empty={<Empty icon={Shapes4} title="No vendors here yet" />}
      getRowId={({ id }) => id}
      label="Vendor waitlist"
      page={page}
    />
  );
}
