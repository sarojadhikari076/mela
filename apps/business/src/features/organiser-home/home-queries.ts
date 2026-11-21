import {
  attentionControllerList,
  eventsControllerList,
  ordersControllerListAll,
  ordersControllerTrend,
} from '@mela/api-client';
import {
  attentionListSchema,
  eventListSchema,
  orderListSchema,
  salesTrendSchema,
  type AttentionList,
  type CurrencyCode,
  type EventView,
  type OrderSummary,
  type SalesTrend,
} from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';

/** Everything the organiser's Home reads, which a live signal makes stale. */
export const homeKey = (organizationId: string) => ['organiser-home', organizationId] as const;

/** Home's last few orders and soonest events. */
const RECENT_ORDERS = 5;
const UPCOMING_SHOWN = 3;
/** Enough published events to find the next three that haven't ended. */
const UPCOMING_READ = 20;

/** Sales by day over the last `days`, in one currency at a time (decision 431). */
export const salesTrendQuery = (organizationId: string, days: number, currency?: CurrencyCode) =>
  queryOptions({
    queryKey: [...homeKey(organizationId), 'trend', days, currency ?? null] as const,
    queryFn: async (): Promise<SalesTrend> => {
      const reply = await ordersControllerTrend({
        client: api,
        path: { orgId: organizationId },
        query: { days, currency },
        throwOnError: true,
      });

      return salesTrendSchema.parse(reply.data);
    },
  });

/** The newest paid orders, across every event. */
export const recentOrdersQuery = (organizationId: string) =>
  queryOptions({
    queryKey: [...homeKey(organizationId), 'recent-orders'] as const,
    queryFn: async (): Promise<{ items: OrderSummary[]; total: number }> => {
      const reply = await ordersControllerListAll({
        client: api,
        path: { orgId: organizationId },
        query: { page: 1, pageSize: RECENT_ORDERS, sort: 'paidAt', dir: 'desc' },
        throwOnError: true,
      });
      const { items, total } = orderListSchema.parse(reply.data);

      return { items, total };
    },
  });

/** What needs the organiser, and the attendee reports waiting, as the dashboard's bell shows. */
export const attentionQuery = (organizationId: string) =>
  queryOptions({
    queryKey: [...homeKey(organizationId), 'attention'] as const,
    queryFn: async (): Promise<AttentionList> => {
      const reply = await attentionControllerList({
        client: api,
        path: { orgId: organizationId },
        throwOnError: true,
      });

      return attentionListSchema.parse(reply.data);
    },
  });

/** The next published events that haven't ended, soonest first. */
export const comingUpQuery = (organizationId: string) =>
  queryOptions({
    queryKey: [...homeKey(organizationId), 'coming-up'] as const,
    queryFn: async (): Promise<EventView[]> => {
      const reply = await eventsControllerList({
        client: api,
        path: { orgId: organizationId },
        query: {
          page: 1,
          pageSize: UPCOMING_READ,
          status: 'PUBLISHED',
          sort: 'startsAt',
          dir: 'asc',
        },
        throwOnError: true,
      });
      const now = Date.now();

      return eventListSchema
        .parse(reply.data)
        .items.filter(({ endsAt }) => Date.parse(endsAt) > now)
        .slice(0, UPCOMING_SHOWN);
    },
  });
