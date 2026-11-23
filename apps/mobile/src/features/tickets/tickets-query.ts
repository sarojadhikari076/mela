import { accountControllerOrders, orderTicketsControllerFind } from '@mela/api-client';
import { accountOrdersSchema, orderTicketsSchema } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';

/** The signed-in person's orders, each with the token that opens it (decision 1033). */
export const accountOrdersQuery = queryOptions({
  queryKey: ['account', 'orders'],
  queryFn: async () => {
    const { data } = await accountControllerOrders({ client: api, throwOnError: true });

    return accountOrdersSchema.parse(data).orders;
  },
});

/** Why an order didn't open: the server refused its token, or nothing answered. */
export class OrderRefused extends Error {
  constructor() {
    super('The order’s token was refused');
    this.name = 'OrderRefused';
  }
}

/**
 * One order's tickets, by the token its email or the account handed over. Kept with the person's
 * answers, so its QR codes open at a gate with no signal (doc 23).
 */
export function orderTicketsQuery(code: string, token: string) {
  return queryOptions({
    queryKey: ['order', code],
    queryFn: async () => {
      const { data, response } = await orderTicketsControllerFind({
        client: api,
        path: { code },
        headers: { 'x-order-token': token },
      });

      // Only the server refusing means the token is wrong. No answer says nothing about it.
      if (response !== undefined && response.status >= 400 && response.status < 500) {
        throw new OrderRefused();
      }

      if (!response?.ok) {
        throw new Error(`The order answered ${String(response?.status ?? 'nothing')}`);
      }

      return orderTicketsSchema.parse(data);
    },
    enabled: token !== '',
    retry: (count, error) => !(error instanceof OrderRefused) && count < 3,
    // Tickets are still being issued just after paying: ask again until they're ready.
    refetchInterval: (query) => (query.state.data?.isReady === false ? 2_000 : false),
  });
}
