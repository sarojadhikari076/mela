import { roleCan, type OrderDetail } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { OrderScreen, type OrderPowers } from '../../features/orders/order-screen';
import { orderQuery } from '../../features/orders/orders-query';
import { useOrderActions } from '../../features/orders/use-order-actions';
import { useActiveOrganisation } from '../../shared/organisations';

type LoadedOrderProps = { organizationId: string; order: OrderDetail; powers: OrderPowers };

function LoadedOrder({ organizationId, order, powers }: LoadedOrderProps) {
  const actions = useOrderActions(organizationId, order);

  return <OrderScreen {...actions} order={order} powers={powers} />;
}

/** One order, from the Orders tab or Home (doc 23's M5). */
export default function OrderRoute() {
  const t = useTranslations('orders');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organisation } = useActiveOrganisation();
  const order = useQuery({
    ...orderQuery(organisation?.id ?? '', id),
    enabled: organisation !== null,
  });

  if (!organisation) {
    return null;
  }

  return (
    <>
      {/* The code heads the screen itself, so the bar says the event. */}
      <Stack.Screen options={{ title: order.data?.eventName ?? '' }} />
      {order.data ? (
        <LoadedOrder
          order={order.data}
          organizationId={organisation.id}
          powers={{
            canEdit: roleCan(organisation.role, 'write', 'Order'),
            canRefund: roleCan(organisation.role, 'refund', 'Order'),
          }}
        />
      ) : (
        order.isError && <Text className="p-6 text-base text-foreground">{t('notFound')}</Text>
      )}
    </>
  );
}
