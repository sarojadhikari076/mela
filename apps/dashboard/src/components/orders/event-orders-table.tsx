'use client';

import { useQuery } from '@tanstack/react-query';
import type { OrdersControllerListResponse } from '@ticketpulse/api-client';
import { ordersControllerListOptions } from '@ticketpulse/api-client/query';
import { orderListSchema, type ListOrdersQuery, type OrderSummary } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import { useMemo } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

import { OrdersTable } from './orders-table';

/**
 * Doc 18's Phase 4, the one live table. **The event's Orders list and nothing else**: it is the
 * table an organiser watches while tickets sell, and the only one where a row arriving a beat
 * sooner is worth anything. Audience, the audit log, Finance and the platform console stay server
 * components, because nobody watches those and they would lose a first paint for nothing.
 *
 * **The first paint is not lost here either, and `initialData` is why.** The page is still a
 * server component: it resolves the organisation and the event, which is where tenancy and the
 * role check happen, reads the list parameters and fetches the page. That page arrives as
 * `initial` and goes straight into the cache under the key the browser would have read, so the
 * rows are in the HTML and `useQuery` has them before it renders. `LiveProvider` then invalidates
 * `ordersControllerList` on the `orders` topic and the rows update without a round trip through
 * the server component.
 *
 * **Why not `prefetchQuery` and `HydrationBoundary`**, which doc 18 sized as the way to do this:
 * that pattern exists to fetch on the server inside the query client, and this page has already
 * fetched — through `getApiClient()`, which forwards the reader's cookie and whose `API_URL` is
 * an internal address in a real deployment. The generated key carries `baseUrl`, so a prefetch
 * through that client would key the data somewhere the browser never looks, and the cache would
 * be seeded under one name and read under another. Passing the page as a prop sidesteps the whole
 * question: one fetch, one key, and the key is the browser's.
 *
 * `initialDataUpdatedAt` is deliberately left alone: the data is as fresh as this render, so the
 * provider's 30-second `staleTime` applies from now and nothing refetches on mount.
 */
export type EventOrdersTableProps = {
  organizationId: string;
  eventId: string;
  /** The event's timezone. Every date on this table is in it, not the reader's (doc 04). */
  timeZone: string;
  /** Exactly the parameters the server read with, so the key matches what it fetched. */
  query: ListOrdersQuery;
  /** The page the server component already fetched, typed as the client's own response. */
  initial: OrdersControllerListResponse;
  isFiltered: boolean;
  canReadHealth: boolean;
  canRefund: boolean;
};

export function EventOrdersTable({
  organizationId,
  eventId,
  timeZone,
  query,
  initial,
  isFiltered,
  canReadHealth,
  canRefund,
}: EventOrdersTableProps) {
  const { data } = useQuery({
    ...ordersControllerListOptions({
      client: browserApi,
      path: { orgId: organizationId, eventId },
      query,
    }),
    initialData: initial,
  });

  // The generated client types a plain nullable string as unknown, so the rows are parsed here
  // exactly as the server component parses them — the contract defect decision 335's `orNull`
  // spelling fixed going forward and `openapi.json` still carries. Memoised because `data` is
  // referentially stable between renders and this walks every row.
  const page = useMemo(() => orderListSchema.parse(data), [data]);

  return (
    <OrdersTable
      canReadHealth={canReadHealth}
      canRefund={canRefund}
      isFiltered={isFiltered}
      organizationId={organizationId}
      page={{
        ...page,
        items: page.items.map((order: OrderSummary) => ({
          ...order,
          when: formatDateTime(order.paidAt, { timeZone }),
        })),
      }}
    />
  );
}
