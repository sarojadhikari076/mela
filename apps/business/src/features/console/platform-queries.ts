import {
  platformAnnouncementsControllerList,
  platformControllerAuditLog,
  platformControllerDescribeSystem,
  platformSaaitControllerYear,
  platformSettingsControllerList,
  platformDiscoveryControllerArtists,
  platformDiscoveryControllerOverview,
  platformDiscoveryControllerVenues,
} from '@mela/api-client';
import {
  platformAnnouncementListSchema,
  platformAuditListSchema,
  platformSettingListSchema,
  mergeCandidateListSchema,
  platformDiscoverySchema,
  platformSystemSchema,
  saaitYearSchema,
  type PLATFORM_AUDIT_FILTERS,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { nextPage, PAGE_SIZE } from '../../shared/paging';
import { api } from '../../shared/session';

import { CONSOLE_KEY } from './console-queries';

export type LogFilter = (typeof PLATFORM_AUDIT_FILTERS)[number];

/** Everything Mela's staff did (decision 1032), newest first, found by who or what. */
export const logQuery = (target: LogFilter | null, q: string) =>
  infiniteQueryOptions({
    queryKey: [...CONSOLE_KEY, 'log', target, q] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await platformControllerAuditLog({
        client: api,
        query: {
          target: target ?? undefined,
          q: q === '' ? undefined : q,
          page: pageParam,
          pageSize: PAGE_SIZE,
        },
        throwOnError: true,
      });

      return platformAuditListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** How the API, its database, its queues and the worker stand now. */
export const systemQuery = queryOptions({
  queryKey: [...CONSOLE_KEY, 'system'] as const,
  queryFn: async () => {
    const reply = await platformControllerDescribeSystem({ client: api, throwOnError: true });

    return platformSystemSchema.parse(reply.data);
  },
  // A page staff open to see how things are now, never a minute ago.
  staleTime: 0,
});

/** Every notice to organisers, showing, waiting to show, or ended. */
export const noticesQuery = queryOptions({
  queryKey: [...CONSOLE_KEY, 'notices'] as const,
  queryFn: async () => {
    const reply = await platformAnnouncementsControllerList({ client: api, throwOnError: true });

    return platformAnnouncementListSchema.parse(reply.data);
  },
});

/** One Bikram Sambat year's saait dates (decision 676), and the years there are. */
export const saaitQuery = (year: number) =>
  queryOptions({
    queryKey: [...CONSOLE_KEY, 'saait', year] as const,
    queryFn: async () => {
      const reply = await platformSaaitControllerYear({
        client: api,
        query: { year },
        throwOnError: true,
      });

      return saaitYearSchema.parse(reply.data);
    },
  });

/** Every platform setting: its value now, its default, and who changed it last. */
export const settingsQuery = queryOptions({
  queryKey: [...CONSOLE_KEY, 'settings'] as const,
  queryFn: async () => {
    const reply = await platformSettingsControllerList({ client: api, throwOnError: true });

    return platformSettingListSchema.parse(reply.data);
  },
});

/** What buyers browse, as staff shape it (decision 533): the featured shelf, listed events, cities. */
export const discoveryQuery = queryOptions({
  queryKey: [...CONSOLE_KEY, 'discovery'] as const,
  queryFn: async () => {
    const reply = await platformDiscoveryControllerOverview({ client: api, throwOnError: true });

    return platformDiscoverySchema.parse(reply.data);
  },
});

export type MergeKind = 'artist' | 'venue';

/** Artists or venues by name, to find a duplicate and the one to keep. */
export const candidatesQuery = (kind: MergeKind, q: string) =>
  queryOptions({
    queryKey: [...CONSOLE_KEY, 'candidates', kind, q] as const,
    queryFn: async () => {
      const call =
        kind === 'artist' ? platformDiscoveryControllerArtists : platformDiscoveryControllerVenues;
      const reply = await call({ client: api, query: { q }, throwOnError: true });

      return mergeCandidateListSchema.parse(reply.data);
    },
    enabled: q !== '',
  });
