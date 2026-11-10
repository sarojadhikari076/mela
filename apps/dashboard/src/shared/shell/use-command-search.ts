'use client';

import { eventsControllerList, ordersControllerListAll } from '@mela/api-client';
import { orderListSchema, type EventView, type OrderSummary } from '@mela/contracts';
import { useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

const EMPTY_ORDERS = { items: [], page: 1, pageSize: 1, total: 0 };
const SEARCH_MIN_LENGTH = 2;
const SEARCH_DELAY_MS = 200;
const SEARCH_LIMIT = 8;

export type UseCommandSearchArgs = {
  organizationId: string;
  canReadOrders: boolean;
  isOpen: boolean;
};

/** The events, read on first open, and the server's answers once a query is long enough. */
export function useCommandSearch({ organizationId, canReadOrders, isOpen }: UseCommandSearchArgs) {
  const [events, setEvents] = useState<EventView[] | null>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ events: EventView[]; orders: OrderSummary[] } | null>(null);

  // Loaded on first open, so the palette adds nothing to a page that never uses it.
  useEffect(() => {
    if (!isOpen || events !== null) {
      return;
    }

    let isCurrent = true;

    eventsControllerList({ client: browserApi, path: { orgId: organizationId } })
      .then(({ data }) => {
        if (isCurrent) {
          setEvents(data?.items ?? []);
        }
      })
      .catch(() => {
        // Pages and actions still work, so this isn't worth interrupting anyone for.
        if (isCurrent) {
          setEvents([]);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [isOpen, events, organizationId]);

  // The first list only holds 25 events, so anything longer comes from a search.
  useEffect(() => {
    const q = query.trim();

    if (!isOpen || q.length < SEARCH_MIN_LENGTH) {
      return;
    }

    let isCurrent = true;
    const search = { q, page: 1, pageSize: SEARCH_LIMIT };
    const path = { orgId: organizationId };
    const timer = setTimeout(() => {
      void Promise.all([
        eventsControllerList({ client: browserApi, path, query: search }),
        canReadOrders
          ? ordersControllerListAll({ client: browserApi, path, query: search })
          : { data: undefined },
      ])
        .then(([eventResults, orderResults]) => {
          if (isCurrent) {
            setFound({
              events: eventResults.data?.items ?? [],
              orders: orderListSchema.parse(orderResults.data ?? EMPTY_ORDERS).items,
            });
          }
        })
        .catch(() => {
          // What's already listed still works, so this isn't worth interrupting anyone for.
        });
    }, SEARCH_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [isOpen, query, organizationId, canReadOrders]);

  const results = query.trim().length < SEARCH_MIN_LENGTH ? null : found;

  return { events, query, setQuery, results };
}
