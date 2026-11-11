'use client';

import {
  eventsControllerListOptions,
  ordersControllerListAllOptions,
} from '@mela/api-client/query';
import { orderListSchema, type EventView, type OrderSummary } from '@mela/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useSettledValue } from '../query/use-settled-value';

const SEARCH_MIN_LENGTH = 2;
const SEARCH_DELAY_MS = 200;
const SEARCH_LIMIT = 8;

export type UseCommandSearchArgs = {
  organizationId: string;
  canReadOrders: boolean;
  isOpen: boolean;
};

type Found = { events: EventView[]; orders: OrderSummary[] };

/** The events, read on first open, and the server's answers once a query is long enough. */
export function useCommandSearch({ organizationId, canReadOrders, isOpen }: UseCommandSearchArgs) {
  const [query, setQuery] = useState('');
  const path = { orgId: organizationId };
  const q = useSettledValue(query.trim(), SEARCH_DELAY_MS);
  const isSearching = isOpen && q.length >= SEARCH_MIN_LENGTH;
  const search = { q, page: 1, pageSize: SEARCH_LIMIT };

  // Asked for on first open, so the palette adds nothing to a page that never uses it.
  const listed = useQuery({
    ...eventsControllerListOptions({ client: browserApi, path }),
    enabled: isOpen,
  });
  // The first list only holds 25 events, so anything longer comes from a search. The last
  // answer stays up while the next is on its way.
  const eventHits = useQuery({
    ...eventsControllerListOptions({ client: browserApi, path, query: search }),
    enabled: isSearching,
    placeholderData: keepPreviousData,
  });
  const orderHits = useQuery({
    ...ordersControllerListAllOptions({ client: browserApi, path, query: search }),
    enabled: isSearching && canReadOrders,
    placeholderData: keepPreviousData,
  });

  // A failed read leaves pages and actions working, so it isn't worth interrupting anyone for.
  const events = listed.data?.items ?? (listed.isError ? [] : null);
  const hasAnswer = eventHits.data !== undefined || orderHits.data !== undefined;
  const results: Found | null =
    query.trim().length < SEARCH_MIN_LENGTH || !hasAnswer
      ? null
      : {
          events: eventHits.data?.items ?? [],
          orders: orderHits.data ? orderListSchema.parse(orderHits.data).items : [],
        };

  return { events, query, setQuery, results };
}
