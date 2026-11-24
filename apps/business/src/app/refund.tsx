import { attempt, refundsControllerCreate, refundsControllerQuote } from '@mela/api-client';
import { refundQuoteSchema, refundSchema } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { orderQuery, ordersKey } from '../features/orders/orders-query';
import { RefundForm } from '../features/orders/refund-form';
import { homeKey } from '../shared/home-key';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';

/**
 * A refund of an order, as a page sheet over it (doc 07): quoted by the server as the choices
 * settle, sent once confirmed, and the order, the orders and Home read again after.
 */
export default function RefundRoute() {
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
  const path = { orgId: organizationId, orderId };

  return (
    <SheetPage title={order.data ? t('refundTitle', { code: order.data.code }) : ''}>
      {order.data && (
        <RefundForm
          onQuote={async (selection) => {
            const result = await attempt(() =>
              refundsControllerQuote({ client: api, path, body: selection }),
            );

            return result.ok ? refundQuoteSchema.parse(result.data) : sayProblem(result);
          }}
          onRefund={async (body) => {
            const result = await attempt(() =>
              refundsControllerCreate({ client: api, path, body }),
            );

            if (!result.ok) {
              return sayProblem(result);
            }

            const refund = refundSchema.parse(result.data);

            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ordersKey(organizationId) }),
              queryClient.invalidateQueries({ queryKey: homeKey(organizationId) }),
            ]);
            toast.show({
              variant: 'success',
              label: t('refundDone', { amount: formatMoney(refund.amount) }),
            });
            router.back();

            return null;
          }}
          order={order.data}
        />
      )}
    </SheetPage>
  );
}
