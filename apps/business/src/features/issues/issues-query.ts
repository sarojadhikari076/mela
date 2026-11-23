import {
  eventsControllerList,
  issuesControllerAssignees,
  issuesControllerFind,
  issuesControllerList,
} from '@mela/api-client';
import {
  eventListSchema,
  issueAssigneesSchema,
  issueDetailSchema,
  issueListSchema,
  type ISSUE_STATUS_FILTERS,
  type IssueDetail,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { nextPage, PAGE_SIZE } from '../../shared/paging';
import { api } from '../../shared/session';

/** Everything read about an organisation's issues, which any change to one makes stale. */
export const issuesKey = (organizationId: string) => ['issues', organizationId] as const;

export type IssueFilter = (typeof ISSUE_STATUS_FILTERS)[number];

/**
 * The inbox: what's still to do by default, the latest activity first; one event's alone when it's
 * given, as the event's own Issues page lists them (decision 1023).
 */
export const issueListQuery = (
  organizationId: string,
  q: string,
  status: IssueFilter,
  eventId: string | null = null,
) =>
  infiniteQueryOptions({
    queryKey: [...issuesKey(organizationId), 'list', q, status, eventId] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await issuesControllerList({
        client: api,
        path: { orgId: organizationId },
        query: {
          page: pageParam,
          pageSize: PAGE_SIZE,
          q: q === '' ? undefined : q,
          eventId: eventId ?? undefined,
          status,
          sort: 'lastActivityAt',
          dir: 'desc',
        },
        throwOnError: true,
      });

      return issueListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** One issue with its whole thread. */
export const issueQuery = (organizationId: string, issueId: string) =>
  queryOptions({
    queryKey: [...issuesKey(organizationId), 'issue', issueId] as const,
    queryFn: async (): Promise<IssueDetail> => {
      const reply = await issuesControllerFind({
        client: api,
        path: { orgId: organizationId, issueId },
        throwOnError: true,
      });

      return issueDetailSchema.parse(reply.data);
    },
  });

/** Who it can be given to: the roles that work issues, and door staff on its event. */
export const assigneesQuery = (organizationId: string, issueId: string) =>
  queryOptions({
    queryKey: [...issuesKey(organizationId), 'assignees', issueId] as const,
    queryFn: async () => {
      const reply = await issuesControllerAssignees({
        client: api,
        path: { orgId: organizationId, issueId },
        throwOnError: true,
      });

      return issueAssigneesSchema.parse(reply.data).items;
    },
  });

/** The events something can be logged at: those on sale, the soonest first. */
export const loggableEventsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: [...issuesKey(organizationId), 'events'] as const,
    queryFn: async () => {
      const reply = await eventsControllerList({
        client: api,
        path: { orgId: organizationId },
        query: { page: 1, pageSize: 20, status: 'PUBLISHED', sort: 'startsAt', dir: 'asc' },
        throwOnError: true,
      });

      return eventListSchema.parse(reply.data).items;
    },
  });
