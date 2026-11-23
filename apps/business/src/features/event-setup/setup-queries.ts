import {
  optionGroupsControllerList,
  poolsControllerList,
  promoCodesControllerList,
  ticketCategoriesControllerList,
  ticketTypesControllerList,
} from '@mela/api-client';
import {
  categoryListSchema,
  optionGroupListSchema,
  poolListSchema,
  promoCodeListSchema,
  ticketTypeListSchema,
  type PromoState,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { nextPage, PAGE_SIZE } from '../../shared/paging';
import { api } from '../../shared/session';

/** Everything read about an event's setup, which any change to it makes stale. */
export const setupKey = (organizationId: string, eventId: string) =>
  ['event-setup', organizationId, eventId] as const;

type EventPath = { orgId: string; eventId: string };

const pathOf = (organizationId: string, eventId: string): EventPath => ({
  orgId: organizationId,
  eventId,
});

/** Its ticket categories, in the order buyers see them. */
export const categoriesQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...setupKey(organizationId, eventId), 'categories'] as const,
    queryFn: async () => {
      const reply = await ticketCategoriesControllerList({
        client: api,
        path: pathOf(organizationId, eventId),
        throwOnError: true,
      });

      return categoryListSchema.parse(reply.data).items;
    },
  });

/** Its tickets, each with its category, place in it, price and stock. */
export const ticketTypesQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...setupKey(organizationId, eventId), 'ticket-types'] as const,
    queryFn: async () => {
      const reply = await ticketTypesControllerList({
        client: api,
        path: pathOf(organizationId, eventId),
        throwOnError: true,
      });

      return ticketTypeListSchema.parse(reply.data).items;
    },
  });

/** The questions buyers answer, such as T-shirt size. */
export const optionGroupsQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...setupKey(organizationId, eventId), 'option-groups'] as const,
    queryFn: async () => {
      const reply = await optionGroupsControllerList({
        client: api,
        path: pathOf(organizationId, eventId),
        throwOnError: true,
      });

      return optionGroupListSchema.parse(reply.data).items;
    },
  });

/** The limits several tickets share. */
export const poolsQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...setupKey(organizationId, eventId), 'pools'] as const,
    queryFn: async () => {
      const reply = await poolsControllerList({
        client: api,
        path: pathOf(organizationId, eventId),
        throwOnError: true,
      });

      return poolListSchema.parse(reply.data).items;
    },
  });

/** Its promo codes, a page at a time, found by code and narrowed by how each stands. */
export const promoCodesQuery = (
  organizationId: string,
  eventId: string,
  q: string,
  state: PromoState | null,
) =>
  infiniteQueryOptions({
    queryKey: [...setupKey(organizationId, eventId), 'promo-codes', q, state] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await promoCodesControllerList({
        client: api,
        path: pathOf(organizationId, eventId),
        query: {
          page: pageParam,
          pageSize: PAGE_SIZE,
          q: q === '' ? undefined : q,
          state: state ?? undefined,
        },
        throwOnError: true,
      });

      return promoCodeListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });
