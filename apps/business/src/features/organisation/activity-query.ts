import { auditControllerList } from '@mela/api-client';
import { auditListSchema, type AuditCategory } from '@mela/contracts';
import { infiniteQueryOptions } from '@tanstack/react-query';

import { nextPage, PAGE_SIZE } from '../../shared/paging';
import { api } from '../../shared/session';

/** The organisation's activity, newest first, found by who or what and narrowed to an area. */
export const activityQuery = (organizationId: string, q: string, category: AuditCategory | null) =>
  infiniteQueryOptions({
    queryKey: ['activity', organizationId, q, category] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await auditControllerList({
        client: api,
        path: { orgId: organizationId },
        query: {
          page: pageParam,
          pageSize: PAGE_SIZE,
          q: q === '' ? undefined : q,
          category: category ?? undefined,
        },
        throwOnError: true,
      });

      return auditListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });
