import { attempt, ordersControllerResendEmail, refundsControllerCancel } from '@mela/api-client';
import type { OrderDetail } from '@mela/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslations } from 'use-intl';

import { homeKey } from '../../shared/home-key';
import { usePdfActions } from '../../shared/pdf';
import { useProblem } from '../../shared/problem';
import { api } from '../../shared/session';

import type { OrderActions } from './order-screen';
import { ordersKey } from './orders-query';

type Request = Parameters<typeof attempt<unknown>>[0];

/**
 * What can be done with an order from its screen (doc 23's M5): sent and answered here, the
 * orders and the Home read again after, and said in a toast; or opened in a sheet of its own.
 */
export function useOrderActions(
  organizationId: string,
  order: OrderDetail,
): OrderActions & { isBusy: boolean } {
  const t = useTranslations('orders');
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const pdf = usePdfActions(t('pdfFailed'));
  const [isBusy, setIsBusy] = useState(false);
  const path = { orgId: organizationId, orderId: order.id };
  const pdfOf = (file: 'tickets' | 'invoice') => ({
    path: `/v1/organizations/${organizationId}/orders/${order.id}/${file}.pdf`,
    folder: 'orders',
    fileName: `${order.code}${file === 'invoice' ? '-invoice' : ''}.pdf`,
  });

  async function run(request: Request, done: string) {
    setIsBusy(true);
    const result = await attempt(request);

    setIsBusy(false);

    if (!result.ok) {
      toast.show({ variant: 'danger', label: sayProblem(result) });
      return;
    }

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ordersKey(organizationId) }),
      queryClient.invalidateQueries({ queryKey: homeKey(organizationId) }),
    ]);
    toast.show({ variant: 'success', label: done });
  }

  return {
    isBusy: isBusy || pdf.isBusy,
    onResend: () => {
      void run(() => ordersControllerResendEmail({ client: api, path }), t('resent'));
    },
    // A box office sale is cancelled, not refunded: its money was paid at the door (decision 456).
    onCancel: () => {
      Alert.alert(
        t('actions.cancel.title', { code: order.code }),
        `${t('actions.cancel.ticketsStop')}${t('actions.cancel.noMoney')}`,
        [
          { text: t('actions.cancel.keep'), style: 'cancel' },
          {
            text: t('actions.cancel.confirm'),
            style: 'destructive',
            onPress: () => {
              void run(
                () =>
                  refundsControllerCancel({
                    client: api,
                    path,
                    body: { returnToSale: false, overrideScanned: false },
                  }),
                t('actions.cancel.done', { code: order.code }),
              );
            },
          },
        ],
      );
    },
    onRefund: () => {
      router.push({ pathname: '/refund', params: { orderId: order.id } });
    },
    onEditBuyer: () => {
      router.push({ pathname: '/order-buyer', params: { orderId: order.id } });
    },
    onEditHolder: (ticketId) => {
      router.push({ pathname: '/order-holder', params: { orderId: order.id, ticketId } });
    },
    onPrintTickets: () => {
      void pdf.print(pdfOf('tickets'));
    },
    onShareTickets: () => {
      void pdf.share(pdfOf('tickets'));
    },
    onInvoice: () => {
      void pdf.share(pdfOf('invoice'));
    },
  };
}
