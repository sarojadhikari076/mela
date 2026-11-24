'use client';

import { Shapes4 } from '@gravity-ui/icons';
import type { Page, PlatformVendorInterest } from '@mela/contracts';

import { VENDOR_AREA_LABELS, VENDOR_CATEGORY_LABELS } from '../../lib/labels/platform-labels';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { Empty, LINK, type Dated } from './platform-table-parts';

/** A vendor's row: `when` is when they first joined, formatted on the server. */
export type VendorInterestTableProps = { page: Page<Dated<PlatformVendorInterest>> };

/** Where they are: a Valley district, or the town they named outside it. */
const placeOf = ({ area, town }: PlatformVendorInterest) =>
  area === 'ELSEWHERE' ? town : VENDOR_AREA_LABELS[area];

/**
 * The vendor waitlist (decision 1104): who to call, what they offer and where, and a page of their
 * work. A number opens the phone's dialler and a link opens in a new tab; staff call each back.
 */
export function VendorInterestTable({ page }: VendorInterestTableProps) {
  const columns: DataColumn<Dated<PlatformVendorInterest>>[] = [
    {
      id: 'vendor',
      header: 'Vendor',
      isRowHeader: true,
      cell: ({ name, business, source }) => (
        <span className="cell-stack whitespace-normal">
          <span className="font-medium">{business === '' ? name : business}</span>
          <span className="text-xs text-muted">
            {[business === '' ? null : name, source === 'VISIT' ? 'Signed up at a visit' : null]
              .filter(Boolean)
              .join(' · ') || 'Signed up on the page'}
          </span>
        </span>
      ),
    },
    {
      id: 'services',
      card: 'meta',
      header: 'Offers',
      cell: ({ categories }) => (
        <span className="whitespace-normal">
          {categories.map((category) => VENDOR_CATEGORY_LABELS[category]).join(', ')}
        </span>
      ),
    },
    {
      id: 'place',
      card: 'meta',
      header: 'Based in',
      cell: (row) => <span className="whitespace-nowrap">{placeOf(row)}</span>,
    },
    {
      id: 'contact',
      card: 'meta',
      header: 'Call',
      cell: ({ phone, email }) => (
        <span className="cell-stack">
          <a className={`${LINK} tabular-nums`} href={`tel:${phone}`}>
            {phone}
          </a>
          {email !== '' && <span className="text-xs text-muted">{email}</span>}
        </span>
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
          <a className={LINK} href={link} rel="noopener noreferrer nofollow" target="_blank">
            {new URL(link).hostname.replace(/^www\./, '')}
          </a>
        ),
    },
    {
      id: 'note',
      card: 'meta',
      header: 'Note',
      from: 'widest',
      cell: ({ note }) => (
        <span className="line-clamp-2 whitespace-normal text-muted">{note || '—'}</span>
      ),
    },
    {
      id: 'joined',
      card: 'meta',
      header: 'Joined',
      cell: ({ when }) => <span className="whitespace-nowrap">{when}</span>,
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
