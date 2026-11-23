import { usePull } from '@mela/native/pull';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl } from 'react-native';

import { TicketsScreen } from '../../features/tickets/tickets-screen';
import { accountOrdersQuery } from '../../shared/account-orders';
import { useKeptOrders } from '../../shared/kept-orders';
import { PushOffer } from '../../shared/push-offer';
import { useCurrentSession } from '../../shared/session';

/** The Tickets tab: the account's orders, or the ways in without one. */
export default function TicketsRoute() {
  const router = useRouter();
  const { isSignedIn } = useCurrentSession();
  const orders = useQuery({ ...accountOrdersQuery, enabled: isSignedIn });
  const pull = usePull(orders.refetch);
  // Read once as the tab opens: what counts as past moves on with a refresh, not every render.
  const [now] = useState(Date.now);

  return (
    <TicketsScreen
      isError={orders.isError}
      isSignedIn={isSignedIn}
      kept={useKeptOrders()}
      now={now}
      // Pushes are offered over tickets a buyer has, which they tell them about.
      offer={<PushOffer isWanted={isSignedIn && (orders.data?.length ?? 0) > 0} />}
      onAddContact={() => {
        router.navigate('/account');
      }}
      onFind={() => {
        router.push('/find-tickets');
      }}
      onOpen={({ code, token }) => {
        router.push({ pathname: '/order/[code]', params: { code, token } });
      }}
      onRetry={() => {
        void orders.refetch();
      }}
      onSignIn={() => {
        router.push('/sign-in');
      }}
      orders={orders.data}
      refreshControl={<RefreshControl onRefresh={pull.onRefresh} refreshing={pull.isRefreshing} />}
    />
  );
}
