import {
  eventLifecycleControllerReadiness,
  eventsControllerFind,
  eventsControllerList,
  ordersControllerEventSales,
  ordersControllerSalesByEvent,
  refundRunsControllerView,
} from '@mela/api-client';
import {
  eventListSchema,
  eventReadinessSchema,
  eventSalesListSchema,
  eventSchema,
  refundRunSchema,
  salesSummarySchema,
  type EVENT_STATUSES,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { nextPage, PAGE_SIZE } from '../../shared/paging';
import { api } from '../../shared/session';

/** Everything read about an organisation's events, which a change to one makes stale. */
export const eventsKey = (organizationId: string) => ['events', organizationId] as const;

export type EventStatus = (typeof EVENT_STATUSES)[number];

/** The events, the latest first; archived ones only when asked for (the API's default). */
export const eventListQuery = (organizationId: string, q: string, status: EventStatus | null) =>
  infiniteQueryOptions({
    queryKey: [...eventsKey(organizationId), 'list', q, status] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await eventsControllerList({
        client: api,
        path: { orgId: organizationId },
        query: {
          page: pageParam,
          pageSize: PAGE_SIZE,
          q: q === '' ? undefined : q,
          status: status ?? undefined,
          sort: 'startsAt',
          dir: 'desc',
        },
        throwOnError: true,
      });

      return eventListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** Each event's sales, for the list's line under each name. */
export const salesByEventQuery = (organizationId: string) =>
  queryOptions({
    queryKey: [...eventsKey(organizationId), 'sales-by-event'] as const,
    queryFn: async () => {
      const reply = await ordersControllerSalesByEvent({
        client: api,
        path: { orgId: organizationId },
        throwOnError: true,
      });

      return eventSalesListSchema.parse(reply.data).items;
    },
  });

/** One event, with its version for a change. */
export const eventQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...eventsKey(organizationId), 'event', eventId] as const,
    queryFn: async () => {
      const reply = await eventsControllerFind({
        client: api,
        path: { orgId: organizationId, eventId },
        throwOnError: true,
      });

      return eventSchema.parse(reply.data);
    },
  });

/** What it still needs before it can go on sale, and what can be done to it now. */
export const readinessQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...eventsKey(organizationId), 'readiness', eventId] as const,
    queryFn: async () => {
      const reply = await eventLifecycleControllerReadiness({
        client: api,
        path: { orgId: organizationId, eventId },
        throwOnError: true,
      });

      return eventReadinessSchema.parse(reply.data);
    },
  });

/** Its sales, ticket by ticket. */
export const eventSalesQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...eventsKey(organizationId), 'sales', eventId] as const,
    queryFn: async () => {
      const reply = await ordersControllerEventSales({
        client: api,
        path: { orgId: organizationId, eventId },
        throwOnError: true,
      });

      return salesSummarySchema.parse(reply.data);
    },
  });

/** Where refunding a cancelled event has got to. */
export const refundRunQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...eventsKey(organizationId), 'refund-run', eventId] as const,
    queryFn: async () => {
      const reply = await refundRunsControllerView({
        client: api,
        path: { orgId: organizationId, eventId },
        throwOnError: true,
      });

      return refundRunSchema.parse(reply.data);
    },
  });
