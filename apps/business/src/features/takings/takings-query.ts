import {
  bookingPaymentsControllerMoneyDue,
  bookingPaymentsControllerTakings,
} from '@mela/api-client';
import { moneyDueSchema, takingsSchema, type MoneyDue, type TakingsView } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';
import { venueKey } from '../../shared/venue-call';

/**
 * What each cashier saw arrive over some days in Nepal (decisions 724 and 825), to count the till
 * and the account against. Kept on the phone like every account answer.
 */
export function takingsQuery(organizationId: string, from: string, to: string) {
  return queryOptions({
    queryKey: [...venueKey(organizationId), 'takings', from, to] as const,
    queryFn: async (): Promise<TakingsView> => {
      const { data } = await bookingPaymentsControllerTakings({
        client: api,
        path: { orgId: organizationId },
        query: { from, to },
        throwOnError: true,
      });

      return takingsSchema.parse(data);
    },
  });
}

/** What bookings owe on instalments due by a day (decision 726), overdue among them. */
export function moneyDueQuery(organizationId: string, by: string) {
  return queryOptions({
    queryKey: [...venueKey(organizationId), 'money-due', by] as const,
    queryFn: async (): Promise<MoneyDue> => {
      const { data } = await bookingPaymentsControllerMoneyDue({
        client: api,
        path: { orgId: organizationId },
        query: { by },
        throwOnError: true,
      });

      return moneyDueSchema.parse(data);
    },
  });
}
