import {
  functionSheetsControllerDay,
  functionSheetsControllerOne,
  venueHeadcountControllerOf,
} from '@mela/api-client';
import {
  functionSheetDaySchema,
  functionSheetSchema,
  headcountSchema,
  type FunctionSheet,
  type FunctionSheetDay,
  type Headcount,
} from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';
import { venueKey } from '../../shared/venue-call';

/**
 * Every function over a run of days (decision 826), by day, then shift, then hall: the order the
 * floor works them. Kept on the phone, so the week's functions open in a hall with no signal.
 */
export function functionsQuery(organizationId: string, from: string, to: string) {
  return queryOptions({
    queryKey: [...venueKey(organizationId), 'functions', from, to] as const,
    queryFn: async (): Promise<FunctionSheetDay> => {
      const { data } = await functionSheetsControllerDay({
        client: api,
        path: { orgId: organizationId },
        query: { date: from, to },
        throwOnError: true,
      });

      return functionSheetDaySchema.parse(data);
    },
  });
}

/** One function's sheet (decision 680), with the family's number and money only by role. */
export function functionSheetQuery(organizationId: string, bookingId: string) {
  return queryOptions({
    queryKey: [...venueKey(organizationId), 'booking', bookingId, 'sheet'] as const,
    queryFn: async (): Promise<FunctionSheet> => {
      const { data } = await functionSheetsControllerOne({
        client: api,
        path: { orgId: organizationId, bookingId },
        throwOnError: true,
      });

      return functionSheetSchema.parse(data);
    },
  });
}

/** Often enough to watch a hall fill on the night (decision 933). */
export const ARRIVALS_POLL_MS = 20_000;

/**
 * The family's headcount as the venue may read it (doc 22, P2b; rule 4), counts only, and on the
 * night the people the door has let in, read again every twenty seconds while it's open.
 */
export function headcountQuery(organizationId: string, bookingId: string) {
  return queryOptions({
    queryKey: [...venueKey(organizationId), 'booking', bookingId, 'headcount'] as const,
    queryFn: async (): Promise<Headcount> => {
      const { data } = await venueHeadcountControllerOf({
        client: api,
        path: { orgId: organizationId, bookingId },
        throwOnError: true,
      });

      return headcountSchema.parse(data);
    },
    refetchInterval: ARRIVALS_POLL_MS,
  });
}
