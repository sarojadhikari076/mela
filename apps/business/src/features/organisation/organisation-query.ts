import { eventsControllerList } from '@mela/api-client';
import { eventListSchema } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';

/** Enough of the latest published events to know whether one is still to come. */
const LATEST = 20;

/**
 * Whether a published event hasn't ended yet, which keeps tickets on (decision 670): the API refuses
 * a venue alone until then, and General says so before anyone tries.
 */
export const hasEventsToComeQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ['events', organizationId, 'to-come'] as const,
    queryFn: async () => {
      const reply = await eventsControllerList({
        client: api,
        path: { orgId: organizationId },
        query: { status: 'PUBLISHED', sort: 'startsAt', dir: 'desc', pageSize: LATEST },
        throwOnError: true,
      });
      const now = Date.now();

      return eventListSchema.parse(reply.data).items.some(({ endsAt }) => Date.parse(endsAt) > now);
    },
  });
