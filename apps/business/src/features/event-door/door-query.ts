import { checkinControllerStats, doorControllerListGates } from '@mela/api-client';
import { checkinStatsSchema, gateListSchema } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { runningKey } from '../../shared/event-running';
import { api } from '../../shared/session';

/** The event's open gates: where people come in, and which tickets each lets through. */
export const gatesQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...runningKey(organizationId, eventId), 'gates'] as const,
    queryFn: async () => {
      const reply = await doorControllerListGates({
        client: api,
        path: { orgId: organizationId, eventId },
        throwOnError: true,
      });

      return gateListSchema.parse(reply.data).items.filter(({ isArchived }) => !isArchived);
    },
  });

/** How many are in, of how many the tickets admit, and by which gate. */
export const arrivalsQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...runningKey(organizationId, eventId), 'arrivals'] as const,
    queryFn: async () => {
      const reply = await checkinControllerStats({
        client: api,
        path: { orgId: organizationId, eventId },
        throwOnError: true,
      });

      return checkinStatsSchema.parse(reply.data);
    },
  });
