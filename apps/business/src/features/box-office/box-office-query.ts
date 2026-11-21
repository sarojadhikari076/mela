import { boxOfficeControllerListEvents, boxOfficeControllerReport } from '@mela/api-client';
import {
  boxOfficeEventListSchema,
  boxOfficeReportSchema,
  type BoxOfficeEvent,
  type BoxOfficeReport,
} from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';

/** Everything the box office has read for an organisation, which a sale makes stale. */
export const boxOfficeKey = (organizationId: string) => ['box-office', organizationId] as const;

/**
 * The events this account can sell at, what it can sell of each and at what all-in price. Read
 * afresh, as capacity is the server's to decide: a sale needs a connection anyway.
 */
export const boxOfficeEventsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: [...boxOfficeKey(organizationId), 'events'] as const,
    queryFn: async (): Promise<BoxOfficeEvent[]> => {
      const reply = await boxOfficeControllerListEvents({
        client: api,
        path: { orgId: organizationId },
        throwOnError: true,
      });

      return boxOfficeEventListSchema.parse(reply.data).items;
    },
  });

/** An event's takings: the seller's own, for anyone who can't set places aside. */
export const takingsQuery = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...boxOfficeKey(organizationId), 'takings', eventId] as const,
    queryFn: async (): Promise<BoxOfficeReport> => {
      const reply = await boxOfficeControllerReport({
        client: api,
        path: { orgId: organizationId, eventId },
        throwOnError: true,
      });

      return boxOfficeReportSchema.parse(reply.data);
    },
  });
