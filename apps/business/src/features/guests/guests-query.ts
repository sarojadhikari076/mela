import { guestsControllerList } from '@mela/api-client';
import { guestListSchema, type GuestStatus } from '@mela/contracts';
import { infiniteQueryOptions } from '@tanstack/react-query';

import { runningKey } from '../../shared/event-running';
import { nextPage, PAGE_SIZE } from '../../shared/paging';
import { api } from '../../shared/session';

/** Every page of an event's guest list read so far, whatever its search. */
export const guestsKey = (organizationId: string, eventId: string) =>
  [...runningKey(organizationId, eventId), 'guests'] as const;

/** An event's guests, the latest added first, found by name, email, note or order code. */
export const guestListQuery = (
  organizationId: string,
  eventId: string,
  q: string,
  status: GuestStatus | null,
) =>
  infiniteQueryOptions({
    queryKey: [...guestsKey(organizationId, eventId), q, status] as const,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const reply = await guestsControllerList({
        client: api,
        path: { orgId: organizationId, eventId },
        query: {
          page: pageParam,
          pageSize: PAGE_SIZE,
          q: q === '' ? undefined : q,
          status: status ?? undefined,
        },
        throwOnError: true,
      });

      return guestListSchema.parse(reply.data);
    },
    getNextPageParam: nextPage,
  });
