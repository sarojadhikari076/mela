import { attempt, ordersControllerResendEmail, refundsControllerCancel } from '@mela/api-client';
import { roleCan, type OrderDetail, type OrganizationRole } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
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

/** What an action needs of an order: which, and its code to say in a confirmation. */
export type OrderRef = Pick<OrderDetail, 'id' | 'code'>;

/**
 * What can be done with an order (doc 23's M5), for any order a list or a screen holds: sent and
 * answered here, the orders and the Home read again after, and said in a toast; or opened in a
 * sheet of its own. The Orders tab's rows (decision 1082) and an order's own screen share it.
 */
function useOrderCalls(organizationId: string) {
  const t = useTranslations('orders');
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const pdf = usePdfActions(t('pdfFailed'));
  const [isBusy, setIsBusy] = useState(false);
  const pathOf = (order: OrderRef) => ({ orgId: organizationId, orderId: order.id });
  const pdfOf = (order: OrderRef, file: 'tickets' | 'invoice') => ({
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
    resend: (order: OrderRef) => {
      void run(
        () => ordersControllerResendEmail({ client: api, path: pathOf(order) }),
        t('resent'),
      );
    },
    // A box office sale is cancelled, not refunded: its money was paid at the door (decision 456).
    cancel: (order: OrderRef) => {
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
                    path: pathOf(order),
                    body: { returnToSale: false, overrideScanned: false },
                  }),
                t('actions.cancel.done', { code: order.code }),
              );
            },
          },
        ],
      );
    },
    refund: (order: OrderRef) => {
      router.push({ pathname: '/refund', params: { orderId: order.id } });
    },
    editBuyer: (order: OrderRef) => {
      router.push({ pathname: '/order-buyer', params: { orderId: order.id } });
    },
    editHolder: (order: OrderRef, ticketId: string) => {
      router.push({ pathname: '/order-holder', params: { orderId: order.id, ticketId } });
    },
    printTickets: (order: OrderRef) => {
      void pdf.print(pdfOf(order, 'tickets'));
    },
    shareTickets: (order: OrderRef) => {
      void pdf.share(pdfOf(order, 'tickets'));
    },
    shareInvoice: (order: OrderRef) => {
      void pdf.share(pdfOf(order, 'invoice'));
    },
  };
}

/** What can be done with an order from its own screen (doc 23's M5): the calls, bound to it. */
export function useOrderActions(
  organizationId: string,
  order: OrderDetail,
): OrderActions & { isBusy: boolean } {
  const calls = useOrderCalls(organizationId);

  return {
    isBusy: calls.isBusy,
    onResend: () => {
      calls.resend(order);
    },
    onCancel: () => {
      calls.cancel(order);
    },
    onRefund: () => {
      calls.refund(order);
    },
    onEditBuyer: () => {
      calls.editBuyer(order);
    },
    onEditHolder: (ticketId) => {
      calls.editHolder(order, ticketId);
    },
    onPrintTickets: () => {
      calls.printTickets(order);
    },
    onShareTickets: () => {
      calls.shareTickets(order);
    },
    onInvoice: () => {
      calls.shareInvoice(order);
    },
  };
}

/**
 * What the Orders tab's rows do to an order (decision 1082), each only for a role that may: the
 * same checks as the order's own page, which sends tickets again as a writer and refunds or
 * cancels as one who may refund.
 */
export function useOrderRowHandlers(organisation: { id: string; role: OrganizationRole } | null) {
  const calls = useOrderCalls(organisation?.id ?? '');
  const role = organisation?.role;
  const canEdit = role !== undefined && roleCan(role, 'write', 'Order');
  const canRefund = role !== undefined && roleCan(role, 'refund', 'Order');

  return {
    onResend: canEdit ? calls.resend : undefined,
    onShareTickets: calls.shareTickets,
    onRefund: canRefund ? calls.refund : undefined,
    onCancel: canRefund ? calls.cancel : undefined,
  };
}
