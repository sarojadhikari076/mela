import type { AccountOrders } from '@mela/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { accountOrdersQuery } from '../../shared/account-orders';
import { useKeptOrders } from '../../shared/kept-orders';
import { useCurrentSession } from '../../shared/session';

import { orderTicketsQuery } from './tickets-query';

type AccountOrder = AccountOrders['orders'][number];

const DAY_MS = 86_400_000;

/** Still to come, or begun in the last day: the tickets a buyer may need at a gate. */
const isAhead = ({ startsAt }: AccountOrder, now: number) =>
  startsAt === null || Date.parse(startsAt) > now - DAY_MS;

/**
 * Keeps every upcoming order's tickets on the phone as the app starts (decision 1063): the
 * account's and the ones kept from buying signed out, each fetched once into the kept cache, so a
 * ticket opens at a gate with no signal even if its order was never opened here.
 */
export function useTicketsKeptOffline(): void {
  const queryClient = useQueryClient();
  const { isSignedIn } = useCurrentSession();
  const account = useQuery({ ...accountOrdersQuery, enabled: isSignedIn });
  const kept = useKeptOrders();

  useEffect(() => {
    const now = Date.now();

    for (const order of [...(account.data ?? []), ...kept]) {
      if (order.token !== '' && isAhead(order, now)) {
        queryClient.query(orderTicketsQuery(order.code, order.token)).catch(() => undefined);
      }
    }
  }, [account.data, kept, queryClient]);
}
