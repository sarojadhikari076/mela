import { roleCan, type OrderDetail } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { OrderScreen, type OrderPowers } from '../../features/orders/order-screen';
import { orderQuery } from '../../features/orders/orders-query';
import { useOrderActions } from '../../features/orders/use-order-actions';
import { useActiveOrganisation } from '../../shared/organisations';
import { RunningPage } from '../../shared/running-page';
import { usePull } from '../../shared/use-pull';

type LoadedOrderProps = {
  organizationId: string;
  order: OrderDetail;
  powers: OrderPowers;
  pull: ReturnType<typeof usePull>;
};

function LoadedOrder({ organizationId, order, powers, pull }: LoadedOrderProps) {
  const actions = useOrderActions(organizationId, order);

  return (
    <OrderScreen
      {...actions}
      isRefreshing={pull.isRefreshing}
      onRefresh={pull.onRefresh}
      order={order}
      powers={powers}
    />
  );
}

/** One order, from the Orders tab or Home (doc 23's M5); its rows' shape until it's read. */
export default function OrderRoute() {
  const t = useTranslations('orders');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organisation } = useActiveOrganisation();
  const order = useQuery({
    ...orderQuery(organisation?.id ?? '', id),
    enabled: organisation !== null,
  });
  const pull = usePull(order.refetch);

  if (!organisation) {
    return null;
  }

  return (
    <>
      {/* The buyer heads the screen itself, so the bar says the event. */}
      <Stack.Screen options={{ title: order.data?.eventName ?? '' }} />
      {order.data ? (
        <LoadedOrder
          order={order.data}
          organizationId={organisation.id}
          powers={{
            canEdit: roleCan(organisation.role, 'write', 'Order'),
            canRefund: roleCan(organisation.role, 'refund', 'Order'),
          }}
          pull={pull}
        />
      ) : (
        <RunningPage
          failed={order.isError}
          isLoaded={false}
          isRefreshing={false}
          onRefresh={pull.onRefresh}
          onRetry={() => {
            void order.refetch();
          }}
          words={{ failed: t('notFound'), retry: t('retry') }}
        >
          {null}
        </RunningPage>
      )}
    </>
  );
}
