import {
  ordersControllerAudience,
  ordersControllerFind,
  ordersControllerListAll,
} from '@mela/api-client';
import {
  audienceListSchema,
  orderDetailSchema,
  orderListSchema,
  type ORDER_STATUSES,
  type OrderDetail,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';

/** Everything read about an organisation's orders, which any change to one makes stale. */
export const ordersKey = (organizationId: string) => ['orders', organizationId] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** A page at a time as the list is scrolled, as the dashboard's table pages. */
const PAGE_SIZE = 30;

/** A page of a list, which says how many there are in all. */
type Counted = { total: number };

/** The page after these, while there are more. */
const nextPage = (last: Counted, pages: readonly unknown[]) =>
  pages.length * PAGE_SIZE < last.total ? pages.length + 1 : undefined;

/** Orders across every event, newest first, matching a code, name or email, and a status. */
export const orderListQuery = (organizationId: string, q: string, status: OrderStatus | null) =>
  infiniteQueryOptions({
    queryKey: [...ordersKey(organizationId), 'list', q, status] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await ordersControllerListAll({
        client: api,
        path: { orgId: organizationId },
        query: {
          page: pageParam,
          pageSize: PAGE_SIZE,
          q: q === '' ? undefined : q,
          status: status ?? undefined,
          sort: 'paidAt',
          dir: 'desc',
        },
        throwOnError: true,
      });

      return orderListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** Everyone who has bought, with what they spent, the most recent first. */
export const audienceQuery = (organizationId: string, q: string) =>
  infiniteQueryOptions({
    queryKey: [...ordersKey(organizationId), 'audience', q] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await ordersControllerAudience({
        client: api,
        path: { orgId: organizationId },
        query: {
          page: pageParam,
          pageSize: PAGE_SIZE,
          q: q === '' ? undefined : q,
          sort: 'lastOrderAt',
          dir: 'desc',
        },
        throwOnError: true,
      });

      return audienceListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** One order, all of it: the buyer, its tickets, its money and its refunds. */
export const orderQuery = (organizationId: string, orderId: string) =>
  queryOptions({
    queryKey: [...ordersKey(organizationId), 'order', orderId] as const,
    queryFn: async (): Promise<OrderDetail> => {
      const reply = await ordersControllerFind({
        client: api,
        path: { orgId: organizationId, orderId },
        throwOnError: true,
      });

      return orderDetailSchema.parse(reply.data);
    },
  });
