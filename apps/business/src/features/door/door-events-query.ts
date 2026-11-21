import { doorControllerEvents } from '@mela/api-client';
import { doorEventListSchema, type DoorEvent } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';

/** The events and functions this account may scan today in an organisation (decision 1005). */
export const doorEventsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ['door-events', organizationId] as const,
    queryFn: async (): Promise<DoorEvent[]> => {
      const reply = await doorControllerEvents({
        client: api,
        path: { orgId: organizationId },
        throwOnError: true,
      });

      return doorEventListSchema.parse(reply.data).items;
    },
  });
