'use client';

import { Button, Paragraph, SheetBody, SheetHeader, SheetHeading, Skeleton } from '@heroui/react';
import { problemOf } from '@mela/api-client';
import {
  ordersControllerFindOptions,
  ordersControllerSensitiveAnswersOptions,
} from '@mela/api-client/query';
import { orderDetailSchema } from '@mela/contracts';
import { formatDateTimeIn } from '@mela/i18n';
import { SheetPanel, useFocusOnChange } from '@mela/ui';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

import { OrderActions } from './order-actions';
import { OrderAttendeeForm } from './order-attendee-form';
import { OrderBuyerForm } from './order-buyer-form';
import { OrderDetails } from './order-details';
import { OrderRefundForm } from './order-refund-form';

const ORDER_PARAM = 'order';

/** One of the buyer's answers, which only some roles may see. */
type Answer = { question: string; answer: string };

/**
 * The open order lives in the address, so a link can open it and reloading stays on it. History
 * calls don't refetch the list behind it, as with `useUrlTab`.
 */
export function useOpenOrder() {
  const pathname = usePathname();
  const params = useSearchParams();

  const go = useCallback(
    (orderId: string | null) => {
      const next = new URLSearchParams(params);

      if (orderId) {
        next.set(ORDER_PARAM, orderId);
      } else {
        next.delete(ORDER_PARAM);
      }

      const query = next.toString();

      window.history.replaceState(null, '', `${pathname}${query ? `?${query}` : ''}`);
    },
    [params, pathname],
  );

  return {
    orderId: params.get(ORDER_PARAM),
    open: go,
    close: useCallback(() => {
      go(null);
    }, [go]),
  };
}

function DrawerSkeleton() {
  const t = useTranslations('orderDrawer');

  return (
    <div aria-busy="true" aria-label={t('loading')} className="flex flex-col gap-4" role="status">
      <Skeleton className="h-24 rounded-md" />
      <Skeleton className="h-20 rounded-md" />
      <Skeleton className="h-40 rounded-md" />
      <Skeleton className="h-24 rounded-md" />
    </div>
  );
}

type View = 'details' | 'refund' | 'buyer' | 'attendee';

export type OrderDrawerProps = {
  organizationId: string;
  orderId: string;
  canReadHealth: boolean;
  canRefund: boolean;
  onClose: () => void;
};

/** Everything about one order, over the list it was opened from. */
export function OrderDrawer({
  organizationId,
  orderId,
  canReadHealth,
  canRefund,
  onClose,
}: OrderDrawerProps) {
  const t = useTranslations('orderDrawer');
  const tCommon = useTranslations('common');
  const language = useLocale();
  const sayProblem = useProblem();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>('details');
  const heading = useFocusOnChange(view);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const path = useMemo(() => ({ orgId: organizationId, orderId }), [organizationId, orderId]);

  /**
   * Two reads, one state. The health answers are a separate route because only some roles may
   * read them, and a role that may not is simply not asked.
   *
   * Both stop while a form is open, so a refund someone else just made can't change the order
   * under the person typing. What the live stream made stale is read again when they come back to
   * the details, from the cache if nothing happened meanwhile.
   */
  const isFilling = view !== 'details';
  const [found, sensitive] = useQueries({
    queries: [
      { ...ordersControllerFindOptions({ client: browserApi, path }), enabled: !isFilling },
      {
        ...ordersControllerSensitiveAnswersOptions({ client: browserApi, path }),
        enabled: canReadHealth && !isFilling,
      },
    ],
  });

  const order = useMemo(
    () => (found.data === undefined ? undefined : orderDetailSchema.parse(found.data)),
    [found.data],
  );
  const health: Answer[] = sensitive.data?.items ?? [];
  const ticket = order?.tickets.find(({ id }) => id === ticketId);
  const failure = found.error === null ? null : problemOf(found.error);
  const problem =
    failure === null ? null : failure.status === 404 ? t('notFound') : sayProblem(failure);

  /**
   * The list behind can show a status that just changed, so it's read again too. The drawer's own
   * reads are dropped by name, because the generated key has no prefix to drop by.
   */
  function reload() {
    setView('details');
    void queryClient.invalidateQueries({
      queryKey: ordersControllerFindOptions({ client: browserApi, path }).queryKey,
    });
    void queryClient.invalidateQueries({
      queryKey: ordersControllerSensitiveAnswersOptions({ client: browserApi, path }).queryKey,
    });
    router.refresh();
  }

  return (
    <SheetPanel
      label={order ? t('orderCode', { code: order.code }) : t('order')}
      width="md"
      onClose={onClose}
    >
      <SheetHeader>
        <SheetHeading ref={heading} className="outline-none" tabIndex={-1}>
          {view === 'details'
            ? (order?.code ?? t('order'))
            : t(`view.${view}`, { code: order?.code ?? '' })}
        </SheetHeading>
        {order && (
          <Paragraph size="sm" className="text-muted">
            {order.eventName},{' '}
            {formatDateTimeIn(order.paidAt, { timeZone: order.timezone, language })}
          </Paragraph>
        )}
        {order && view === 'details' && (
          <div className="pt-3">
            <OrderActions
              canRefund={canRefund}
              order={order}
              organizationId={organizationId}
              onChanged={reload}
              onEdit={() => {
                setView('buyer');
              }}
              onRefund={() => {
                setView('refund');
              }}
            />
          </div>
        )}
      </SheetHeader>
      <SheetBody>
        {problem ? (
          <div className="flex flex-col items-start gap-3">
            <Paragraph size="sm">{problem}</Paragraph>
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                void found.refetch();
              }}
            >
              {tCommon('tryAgain')}
            </Button>
          </div>
        ) : order && view === 'refund' ? (
          <OrderRefundForm
            order={order}
            organizationId={organizationId}
            onBack={() => {
              setView('details');
            }}
            onDone={reload}
          />
        ) : order && view === 'buyer' ? (
          <OrderBuyerForm
            order={order}
            organizationId={organizationId}
            onBack={() => {
              setView('details');
            }}
            onDone={reload}
          />
        ) : order && view === 'attendee' && ticket ? (
          <OrderAttendeeForm
            key={ticket.id}
            order={order}
            organizationId={organizationId}
            ticket={ticket}
            onBack={() => {
              setView('details');
            }}
            onDone={reload}
          />
        ) : order ? (
          <OrderDetails
            health={health}
            order={order}
            organizationId={organizationId}
            onEditTicket={(id) => {
              setTicketId(id);
              setView('attendee');
            }}
          />
        ) : (
          <DrawerSkeleton />
        )}
      </SheetBody>
    </SheetPanel>
  );
}
