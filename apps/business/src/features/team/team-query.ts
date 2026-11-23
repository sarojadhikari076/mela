import { invitationsControllerList, organizationsControllerMembers } from '@mela/api-client';
import {
  invitationListSchema,
  memberListSchema,
  type InvitationView,
  type OrganizationRole,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { nextPage, PAGE_SIZE } from '../../shared/paging';
import { api } from '../../shared/session';

/** Everything read about an organisation's team, which any change to it makes stale. */
export const teamKey = (organizationId: string) => ['team', organizationId] as const;

/** The members, a page at a time, found by name or email and narrowed to a role. */
export const membersQuery = (organizationId: string, q: string, role: OrganizationRole | null) =>
  infiniteQueryOptions({
    queryKey: [...teamKey(organizationId), 'members', q, role] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await organizationsControllerMembers({
        client: api,
        path: { orgId: organizationId },
        query: {
          page: pageParam,
          pageSize: PAGE_SIZE,
          q: q === '' ? undefined : q,
          role: role ?? undefined,
        },
        throwOnError: true,
      });

      return memberListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });

/** Invitations still open, or lapsed and waiting to be sent again. */
export const invitationsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: [...teamKey(organizationId), 'invitations'] as const,
    queryFn: async (): Promise<InvitationView[]> => {
      const reply = await invitationsControllerList({
        client: api,
        path: { orgId: organizationId },
        throwOnError: true,
      });

      return invitationListSchema.parse(reply.data).items;
    },
  });
