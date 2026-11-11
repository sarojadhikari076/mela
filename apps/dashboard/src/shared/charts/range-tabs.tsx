'use client';

import { SALES_RANGES } from '@mela/contracts';
import { Segmented } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { useList } from '../data/list-scope';

const ALL = 'all';

const DEFAULT_RANGE_DAYS = 30;

/** The range lives in the address, so a chart can be shared as it's seen. */
export function RangeTabs() {
  const t = useTranslations('charts');
  const { params, change } = useList();

  return (
    <Segmented
      label={t('dateRange')}
      options={[
        ...SALES_RANGES.map((days) => ({ id: String(days), label: t('days', { count: days }) })),
        { id: ALL, label: t('allTime') },
      ]}
      value={params.get('days') ?? String(DEFAULT_RANGE_DAYS)}
      onChange={(days) => {
        change({ days: days === String(DEFAULT_RANGE_DAYS) ? null : days });
      }}
    />
  );
}
