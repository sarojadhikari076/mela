'use client';

import {
  Button,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerHeader,
  DrawerHeading,
  Skeleton,
} from '@heroui/react';
import {
  attempt,
  ordersControllerFind,
  ordersControllerSensitiveAnswers,
} from '@ticketpulse/api-client';
import { type OrderDetail, orderDetailSchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useLiveSignal } from '../../shared/live/live-provider';
import { SideDrawer } from '../../shared/side-drawer';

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
  return (
    <div aria-busy="true" aria-label="Loading order" className="flex flex-col gap-4" role="status">
      <Skeleton className="h-24 rounded-md" />
      <Skeleton className="h-20 rounded-md" />
      <Skeleton className="h-40 rounded-md" />
      <Skeleton className="h-24 rounded-md" />
    </div>
  );
}

type Loaded = { order: OrderDetail; health: Answer[] };
type View = 'details' | 'refund' | 'buyer' | 'attendee';

const VIEW_TITLES: Record<Exclude<View, 'details'>, string> = {
  refund: 'Refund',
  buyer: 'Edit buyer',
  attendee: 'Ticket holder',
};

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
  const router = useRouter();
  const [view, setView] = useState<View>('details');
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [attemptCount, setAttemptCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    const path = { orgId: organizationId, orderId };

    async function load() {
      const [found, sensitive] = await Promise.all([
        attempt(() => ordersControllerFind({ client: browserApi, path })),
        canReadHealth
          ? attempt(() => ordersControllerSensitiveAnswers({ client: browserApi, path }))
          : null,
      ]);

      if (!isCurrent) {
        return;
      }

      if (found.ok) {
        setProblem(null);
        setLoaded({
          order: orderDetailSchema.parse(found.data),
          health: sensitive?.ok ? (sensitive.data?.items ?? []) : [],
        });
      } else {
        setProblem(found.status === 404 ? 'This order can’t be found.' : found.message);
      }
    }

    void load();

    return () => {
      isCurrent = false;
    };
  }, [organizationId, orderId, canReadHealth, attemptCount]);

  const order = loaded?.order;
  const ticket = order?.tickets.find(({ id }) => id === ticketId);

  // Someone else's refund, a scan at the door or an email going out. Never mid-form.
  useLiveSignal(
    ({ topic, eventId }) =>
      (topic === 'orders' || topic === 'refunds') && (!order || eventId === order.eventId),
    () => {
      if (view === 'details') {
        setAttemptCount((count) => count + 1);
      }
    },
  );

  /** The list behind can show a status that just changed, so it's read again too. */
  function reload() {
    setView('details');
    setAttemptCount((count) => count + 1);
    router.refresh();
  }

  return (
    <SideDrawer label={order ? `Order ${order.code}` : 'Order'} width="md" onClose={onClose}>
      <DrawerCloseTrigger />
      <DrawerHeader>
        <DrawerHeading>
          {view === 'details'
            ? (order?.code ?? 'Order')
            : `${VIEW_TITLES[view]} ${order?.code ?? ''}`}
        </DrawerHeading>
        {order && (
          <p className="text-sm text-muted">
            {order.eventName}, {formatDateTime(order.paidAt, { timeZone: order.timezone })}
          </p>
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
      </DrawerHeader>
      <DrawerBody>
        {problem ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm">{problem}</p>
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                setProblem(null);
                setAttemptCount((count) => count + 1);
              }}
            >
              Try again
            </Button>
          </div>
        ) : loaded && view === 'refund' ? (
          <OrderRefundForm
            order={loaded.order}
            organizationId={organizationId}
            onBack={() => {
              setView('details');
            }}
            onDone={reload}
          />
        ) : loaded && view === 'buyer' ? (
          <OrderBuyerForm
            order={loaded.order}
            organizationId={organizationId}
            onBack={() => {
              setView('details');
            }}
            onDone={reload}
          />
        ) : loaded && view === 'attendee' && ticket ? (
          <OrderAttendeeForm
            key={ticket.id}
            order={loaded.order}
            organizationId={organizationId}
            ticket={ticket}
            onBack={() => {
              setView('details');
            }}
            onDone={reload}
          />
        ) : loaded ? (
          <OrderDetails
            health={loaded.health}
            order={loaded.order}
            onEditTicket={(id) => {
              setTicketId(id);
              setView('attendee');
            }}
          />
        ) : (
          <DrawerSkeleton />
        )}
      </DrawerBody>
    </SideDrawer>
  );
}
