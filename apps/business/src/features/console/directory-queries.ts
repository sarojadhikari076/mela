import {
  platformOrganizationPolicyControllerPolicy,
  platformOrganizationsControllerFind,
  platformOrganizationsControllerList,
  platformUsersControllerFind,
  platformUsersControllerList,
} from '@mela/api-client';
import {
  platformOrganizationDetailSchema,
  platformOrganizationListSchema,
  platformOrganizationPolicySchema,
  platformUserDetailSchema,
  platformUserListSchema,
  type PLATFORM_ORGANIZATION_FILTERS,
  type PLATFORM_USER_FILTERS,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { nextPage, PAGE_SIZE } from '../../shared/paging';
import { api } from '../../shared/session';

import { CONSOLE_KEY } from './console-queries';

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
