'use client';

import { SALES_RANGES } from '@ticketpulse/contracts';
import { Segmented } from '@ticketpulse/ui';

import { useList } from '../data/list-scope';

const ALL = 'all';

export const DEFAULT_RANGE_DAYS = 30;

const OPTIONS = [
  ...SALES_RANGES.map((days) => ({ id: String(days), label: `${String(days)} days` })),
  { id: ALL, label: 'All time' },
];

/** The range lives in the address, so a chart can be shared as it's seen. */
export function RangeTabs() {
  const { params, change } = useList();

  return (
    <Segmented
      label="Date range"
      options={OPTIONS}
      value={params.get('days') ?? String(DEFAULT_RANGE_DAYS)}
      onChange={(days) => {
        change({ days: days === String(DEFAULT_RANGE_DAYS) ? null : days });
      }}
    />
  );
}
