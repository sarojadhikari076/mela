import { attempt, ordersControllerUpdateBuyer } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { BuyerForm } from '../features/orders/order-forms';
import { orderQuery, ordersKey } from '../features/orders/orders-query';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';

/** The order changed since it was read: the API answers 412 (doc 08's If-Match). */
const CHANGED_ELSEWHERE = 412;

/** The buyer's details on an order, changed in a page sheet over it. */
export default function OrderBuyerRoute() {
  const t = useTranslations('orders');
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const order = useQuery({
    ...orderQuery(organizationId, orderId),
    enabled: organisation !== null,
  });

  return (
    <SheetPage title={t('buyerTitle')}>
      {order.data && (
        <BuyerForm
          onSave={async (body) => {
            const result = await attempt(() =>
              ordersControllerUpdateBuyer({
                client: api,
                path: { orgId: organizationId, orderId },
                headers: { 'If-Match': String(order.data.version) },
                body,
              }),
            );

            if (!result.ok) {
              return result.status === CHANGED_ELSEWHERE ? t('form.conflict') : sayProblem(result);
            }

            await queryClient.invalidateQueries({ queryKey: ordersKey(organizationId) });
            toast.show({ variant: 'success', label: t('form.buyerSaved') });
            router.back();

            return null;
          }}
          order={order.data}
        />
      )}
    </SheetPage>
  );
}
