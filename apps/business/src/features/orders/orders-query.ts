import {
  ordersControllerAttendees,
  ordersControllerAudience,
  ordersControllerFind,
  ordersControllerListAll,
} from '@mela/api-client';
import {
  attendeeListSchema,
  audienceListSchema,
  orderDetailSchema,
  orderListSchema,
  type ORDER_STATUSES,
  type OrderDetail,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { nextPage, PAGE_SIZE } from '../../shared/paging';
import { api } from '../../shared/session';

/** Everything read about an organisation's orders, which any change to one makes stale. */
export const ordersKey = (organizationId: string) => ['orders', organizationId] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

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

/**
 * Everyone with a ticket to one event, a ticket a row (decision 1023), matching a name, an email,
 * an order code or a door code. Under the orders' key, so a refund that voids a ticket shows here.
 */
export const attendeesQuery = (organizationId: string, eventId: string, q: string) =>
  infiniteQueryOptions({
    queryKey: [...ordersKey(organizationId), 'attendees', eventId, q] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await ordersControllerAttendees({
        client: api,
        path: { orgId: organizationId, eventId },
        query: { page: pageParam, pageSize: PAGE_SIZE, q: q === '' ? undefined : q },
        throwOnError: true,
      });

      return attendeeListSchema.parse(reply.data);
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
