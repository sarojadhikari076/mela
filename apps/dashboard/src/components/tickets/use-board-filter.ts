'use client';

import { useMemo, useState } from 'react';

import type { Column } from './board-columns';

export const SHOWN_BY_DEFAULT = 'ACTIVE_ONLY';

export function useBoardFilter(columns: Column[]) {
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<string>(SHOWN_BY_DEFAULT);

  const isFiltered = query.trim() !== '' || stateFilter !== SHOWN_BY_DEFAULT;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return columns.map((column) => ({
      ...column,
      tickets: column.tickets.filter(({ name, salesState }) => {
        const matchesState =
          stateFilter === SHOWN_BY_DEFAULT ? salesState !== 'ARCHIVED' : salesState === stateFilter;

        return matchesState && name.toLowerCase().includes(needle);
      }),
    }));
  }, [columns, query, stateFilter]);

  return { query, setQuery, stateFilter, setStateFilter, isFiltered, visible };
}
