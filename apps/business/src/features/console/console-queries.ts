import {
  platformControllerOverview,
  platformEventsControllerList,
  platformPayoutsControllerList,
  platformRefundsControllerList,
} from '@mela/api-client';
import {
  platformEventListSchema,
  platformOverviewSchema,
  platformPayoutListSchema,
  refundByHandListSchema,
  type BankPayoutStatus,
  type CurrencyCode,
  type EventDiscovery,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { nextPage, PAGE_SIZE } from '../../shared/paging';
import { api } from '../../shared/session';

/**
 * Everything the console reads sits under one key, so an action anywhere in it refreshes the
 * overview's counts and every list at once: a payout approved leaves the queue it was in.
 */
export const CONSOLE_KEY = ['console'] as const;

/** How Mela is doing across every organisation, and what needs someone (decision 1029). */
export const overviewQuery = (currency: CurrencyCode | null) =>
  queryOptions({
    queryKey: [...CONSOLE_KEY, 'overview', currency] as const,
    queryFn: async () => {
      const reply = await platformControllerOverview({
        client: api,
        query: currency === null ? {} : { currency },
        throwOnError: true,
      });

      return platformOverviewSchema.parse(reply.data);
    },
  });

/** Events' listings, the review queue first: published, asked to be listed, still in review. */
export type EventFilter = 'REVIEW' | EventDiscovery | 'TAKEN_DOWN';

const EVENT_QUERIES = {
  REVIEW: { status: 'PUBLISHED', discovery: 'PENDING', listed: 'yes' },
  PENDING: { discovery: 'PENDING' },
  APPROVED: { discovery: 'APPROVED' },
  REJECTED: { discovery: 'REJECTED' },
  TAKEN_DOWN: { takenDown: 'yes' },
} as const satisfies Record<EventFilter, object>;

export const eventsQuery = (filter: EventFilter, q: string) =>
  infiniteQueryOptions({
    queryKey: [...CONSOLE_KEY, 'events', filter, q] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await platformEventsControllerList({
        client: api,
        query: {
          ...EVENT_QUERIES[filter],
          page: pageParam,
          pageSize: PAGE_SIZE,
          q: q === '' ? undefined : q,
        },
        throwOnError: true,
      });

      return platformEventListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** Refunds a person sends from a wallet's merchant portal (decision 465): waiting, or done. */
export const refundsQuery = (view: 'waiting' | 'done') =>
  infiniteQueryOptions({
    queryKey: [...CONSOLE_KEY, 'refunds', view] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await platformRefundsControllerList({
        client: api,
        query: { view, page: pageParam, pageSize: PAGE_SIZE },
        throwOnError: true,
      });

      return refundByHandListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** Payouts to organisers' banks (decision 466), one state at a time, longest waiting first. */
export const payoutsQuery = (status: BankPayoutStatus) =>
  infiniteQueryOptions({
    queryKey: [...CONSOLE_KEY, 'payouts', status] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await platformPayoutsControllerList({
        client: api,
        query: { status, page: pageParam, pageSize: PAGE_SIZE },
        throwOnError: true,
      });

      return platformPayoutListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });
