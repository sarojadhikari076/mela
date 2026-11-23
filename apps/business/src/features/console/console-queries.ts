import {
  platformComplaintsControllerFind,
  platformComplaintsControllerList,
  platformControllerOrders,
  platformControllerOverview,
  platformDoorFeesControllerOwed,
  platformOrganizerChecksControllerDetail,
  platformOrganizerChecksControllerList,
  platformOrganizationPolicyControllerPolicy,
  platformOrganizationsControllerFind,
  platformOrganizationsControllerList,
  platformUsersControllerFind,
  platformUsersControllerList,
  platformEventsControllerList,
  platformPayoutsControllerList,
  platformRefundsControllerList,
} from '@mela/api-client';
import {
  doorFeesOwedListSchema,
  organizerCheckListSchema,
  platformComplaintDetailSchema,
  platformComplaintListSchema,
  platformEventListSchema,
  platformOrderListSchema,
  platformOrganizationDetailSchema,
  platformOrganizationListSchema,
  platformOrganizationPolicySchema,
  platformUserDetailSchema,
  platformUserListSchema,
  platformOverviewSchema,
  platformPayoutListSchema,
  refundByHandListSchema,
  staffOrganizerCheckSchema,
  type COMPLAINT_FILTERS,
  type PLATFORM_ORGANIZATION_FILTERS,
  type PLATFORM_USER_FILTERS,
  type BankPayoutStatus,
  type CurrencyCode,
  type EventDiscovery,
  type OrderStatus,
  type OrganizerCheckStatus,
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

/** Organisers' identity and bank checks (decision 464), waiting first, oldest first. */
export const checksQuery = (status: OrganizerCheckStatus | null) =>
  infiniteQueryOptions({
    queryKey: [...CONSOLE_KEY, 'checks', status] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await platformOrganizerChecksControllerList({
        client: api,
        query: { status: status ?? undefined, page: pageParam, pageSize: PAGE_SIZE },
        throwOnError: true,
      });

      return organizerCheckListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** One organisation's check, with links to its documents that work for five minutes. */
export const checkQuery = (organizationId: string) =>
  queryOptions({
    queryKey: [...CONSOLE_KEY, 'check', organizationId] as const,
    queryFn: async () => {
      const reply = await platformOrganizerChecksControllerDetail({
        client: api,
        path: { id: organizationId },
        throwOnError: true,
      });

      return staffOrganizerCheckSchema.parse(reply.data);
    },
    // The links in it expire, so a check opened again is read again.
    staleTime: 0,
    gcTime: 0,
  });

/** Complaints sent to Mela (decision 501): open, overdue, one's own, or resolved. */
export type ComplaintFilter = (typeof COMPLAINT_FILTERS)[number];

export const complaintsQuery = (filter: ComplaintFilter) =>
  infiniteQueryOptions({
    queryKey: [...CONSOLE_KEY, 'complaints', filter] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await platformComplaintsControllerList({
        client: api,
        query: { filter, page: pageParam, pageSize: PAGE_SIZE },
        throwOnError: true,
      });

      return platformComplaintListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** One complaint, its message and every reply. */
export const complaintQuery = (id: string) =>
  queryOptions({
    queryKey: [...CONSOLE_KEY, 'complaint', id] as const,
    queryFn: async () => {
      const reply = await platformComplaintsControllerFind({
        client: api,
        path: { id },
        throwOnError: true,
      });

      return platformComplaintDetailSchema.parse(reply.data);
    },
  });

/** Mela's fees on door sales no payout has netted (decision 470), longest owed first. */
export const doorFeesQuery = infiniteQueryOptions({
  queryKey: [...CONSOLE_KEY, 'door-fees'] as const,
  initialPageParam: 1,
  queryFn: async ({ pageParam }) => {
    const reply = await platformDoorFeesControllerOwed({
      client: api,
      query: { page: pageParam, pageSize: PAGE_SIZE },
      throwOnError: true,
    });

    return doorFeesOwedListSchema.parse(reply.data);
  },
  getNextPageParam: nextPage,
});

/** Any order on Mela, by its code, the buyer or its payment, for a buyer who writes to Mela. */
export const ordersQuery = (status: OrderStatus | null, q: string) =>
  infiniteQueryOptions({
    queryKey: [...CONSOLE_KEY, 'orders', status, q] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await platformControllerOrders({
        client: api,
        query: {
          status: status ?? undefined,
          q: q === '' ? undefined : q,
          page: pageParam,
          pageSize: PAGE_SIZE,
        },
        throwOnError: true,
      });

      return platformOrderListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

export type OrganisationFilter = (typeof PLATFORM_ORGANIZATION_FILTERS)[number];

/** Every organisation on Mela, found by name, active or suspended. */
export const organisationsQuery = (status: OrganisationFilter | null, q: string) =>
  infiniteQueryOptions({
    queryKey: [...CONSOLE_KEY, 'organisations', status, q] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await platformOrganizationsControllerList({
        client: api,
        query: {
          status: status ?? undefined,
          q: q === '' ? undefined : q,
          page: pageParam,
          pageSize: PAGE_SIZE,
        },
        throwOnError: true,
      });

      return platformOrganizationListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** One organisation: its figures, team, events, staff's notes and what staff changed. */
export const organisationQuery = (id: string) =>
  queryOptions({
    queryKey: [...CONSOLE_KEY, 'organisation', id] as const,
    queryFn: async () => {
      const reply = await platformOrganizationsControllerFind({
        client: api,
        path: { id },
        throwOnError: true,
      });

      return platformOrganizationDetailSchema.parse(reply.data);
    },
  });

/** Its terms with Mela: trust level, fees and their overrides, limits, features, holds. */
export const policyQuery = (id: string) =>
  queryOptions({
    queryKey: [...CONSOLE_KEY, 'policy', id] as const,
    queryFn: async () => {
      const reply = await platformOrganizationPolicyControllerPolicy({
        client: api,
        path: { id },
        throwOnError: true,
      });

      return platformOrganizationPolicySchema.parse(reply.data);
    },
  });

export type PeopleFilter = (typeof PLATFORM_USER_FILTERS)[number];

/** Everyone with an account, found by name or email: staff, disabled, or in no organisation. */
export const peopleQuery = (filter: PeopleFilter | null, q: string) =>
  infiniteQueryOptions({
    queryKey: [...CONSOLE_KEY, 'people', filter, q] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await platformUsersControllerList({
        client: api,
        query: {
          filter: filter ?? undefined,
          q: q === '' ? undefined : q,
          page: pageParam,
          pageSize: PAGE_SIZE,
        },
        throwOnError: true,
      });

      return platformUserListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** One person: their account, their organisations and what staff changed. */
export const personQuery = (id: string) =>
  queryOptions({
    queryKey: [...CONSOLE_KEY, 'person', id] as const,
    queryFn: async () => {
      const reply = await platformUsersControllerFind({
        client: api,
        path: { id },
        throwOnError: true,
      });

      return platformUserDetailSchema.parse(reply.data);
    },
  });
