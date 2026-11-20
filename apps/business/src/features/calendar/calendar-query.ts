import { bookingsControllerMonth } from '@mela/api-client';
import { calendarSchema, type Calendar } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';

/** A Bikram Sambat month, 1 for Baisakh to 12 for Chaitra. */
export type Month = { year: number; month: number };

/** Every answer about a venue's bookings, which a hold or a waitlisting makes stale. */
export const venueKey = (organizationId: string) => ['venue', organizationId] as const;

/**
 * A venue's month of halls by day and shift, one read a month (doc 22, decision 820). An account's
 * answer, so it's kept on the phone and the month last seen opens offline (decision 994).
 */
export function calendarQuery(organizationId: string, { year, month }: Month) {
  return queryOptions({
    queryKey: [...venueKey(organizationId), 'calendar', year, month] as const,
    queryFn: async (): Promise<Calendar> => {
      const { data } = await bookingsControllerMonth({
        client: api,
        path: { orgId: organizationId },
        query: { year, month },
        throwOnError: true,
      });

      return calendarSchema.parse(data);
    },
  });
}
