import { usePull } from '@mela/native/pull';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl } from 'react-native';

import { accountOrdersQuery } from '../../features/tickets/tickets-query';
import { TicketsScreen } from '../../features/tickets/tickets-screen';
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
      now={now}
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
