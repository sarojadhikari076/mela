import { accountControllerOrders } from '@mela/api-client';
import { accountOrdersSchema, type AccountOrders } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from './session';

/** One of the account's orders, with the token that opens it (decision 1033). */
export type AccountOrder = AccountOrders['orders'][number];

/** The signed-in person's orders, each with the token that opens it (decision 1033). */
export const accountOrdersQuery = queryOptions({
  queryKey: ['account', 'orders'],
  queryFn: async () => {
    const { data } = await accountControllerOrders({ client: api, throwOnError: true });

    return accountOrdersSchema.parse(data).orders;
  },
});
