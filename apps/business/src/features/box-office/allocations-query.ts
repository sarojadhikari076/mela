import { boxOfficeControllerListAllocations } from '@mela/api-client';
import { allocationListSchema } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { runningKey } from '../../shared/event-running';
import { api } from '../../shared/session';

/** What each seller holds of each ticket at the event, with what they've sold of it. */
export const allocationsQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...runningKey(organizationId, eventId), 'allocations'] as const,
    queryFn: async () => {
      const reply = await boxOfficeControllerListAllocations({
        client: api,
        path: { orgId: organizationId, eventId },
        throwOnError: true,
      });

      return allocationListSchema.parse(reply.data).items;
    },
  });
