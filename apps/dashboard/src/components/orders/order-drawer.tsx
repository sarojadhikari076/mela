'use client';

import { Pencil } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerHeader,
  DrawerHeading,
  Link,
  Skeleton,
} from '@heroui/react';
import {
  attempt,
  ordersControllerFind,
  ordersControllerSensitiveAnswers,
} from '@ticketpulse/api-client';
import { ORDER_STATUS_LABELS, type OrderDetail, orderDetailSchema } from '@ticketpulse/contracts';
import { formatDateTime, formatMoney } from '@ticketpulse/i18n';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import {
  ORDER_STATUS_COLORS,
  REFUND_REASON_LABELS,
  REFUND_STATUS_LABELS,
} from '../../lib/labels/order-labels';
import { useLiveSignal } from '../../shared/live/live-provider';
import { SideDrawer } from '../../shared/side-drawer';

import { OrderActions } from './order-actions';
import { OrderAttendeeForm } from './order-attendee-form';
import { OrderBuyerForm } from './order-buyer-form';
import { OrderRefundForm } from './order-refund-form';
import { OrderTimeline } from './order-timeline';

const ORDER_PARAM = 'order';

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

export type SectionProps = {
  title: string;
  action?: ReactNode;
  children: ReactNode;
};

function Section({ title, action, children }: SectionProps) {
  return (
    <section className="flex flex-col gap-2 border-t border-separator pt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export type RowProps = { label: string; value: string; isStrong?: boolean };

function Row({ label, value, isStrong }: RowProps) {
  return (
    <div className={`flex justify-between gap-4 text-sm ${isStrong ? 'font-semibold' : ''}`}>
      <dt className={isStrong ? '' : 'text-muted'}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

export type AnswersProps = { answers: Answer[] };

function Answers({ answers }: AnswersProps) {
  return (
    <dl className="flex flex-col gap-2">
      {answers.map(({ question, answer }) => (
        <div key={`${question}:${answer}`} className="flex flex-col">
          <dt className="text-xs text-muted">{question}</dt>
          <dd className="text-sm break-words">{answer}</dd>
        </div>
      ))}
    </dl>
  );
}

export type OrderDetailsProps = {
  order: OrderDetail;
  health: Answer[];
  onEditTicket: (ticketId: string) => void;
};

function OrderDetails({ order, health, onEditTicket }: OrderDetailsProps) {
  const { address, phone, tickets, items, answers } = order;

  return (
    <div className="flex flex-col gap-4">
      <Section
        action={
          order.kind === 'GUEST' ? (
            <Chip
              color={order.status === 'CANCELLED' ? 'default' : 'success'}
              size="sm"
              variant="soft"
            >
              {order.status === 'CANCELLED' ? 'Revoked guest' : 'Guest'}
            </Chip>
          ) : (
            <Chip color={ORDER_STATUS_COLORS[order.status]} size="sm" variant="soft">
              {ORDER_STATUS_LABELS[order.status]}
            </Chip>
          )
        }
        title={order.kind === 'GUEST' ? 'Guest' : 'Buyer'}
      >
        <div className="flex flex-col text-sm">
          <span className="font-medium">{order.buyerName}</span>
          <Link className="break-all" href={`mailto:${order.email}`}>
            {order.email}
          </Link>
          {phone && <span>{phone}</span>}
          {address.length > 0 && (
            <address className="pt-1 text-muted not-italic">{address.join(', ')}</address>
          )}
        </div>
        <p className="text-xs text-muted">
          {order.isEmailed ? 'Confirmation email sent' : 'Confirmation email not sent yet'}
        </p>
      </Section>

      <Section title="Items">
        <ul className="flex flex-col gap-2 text-sm">
          {items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4">
              <span className="min-w-0">
                {item.quantity} × {item.name}
                {item.answers.map(({ question, answer }) => (
                  <span key={question} className="block text-xs text-muted">
                    {question}: {answer}
                  </span>
                ))}
              </span>
              <span className="shrink-0 tabular-nums">{formatMoney(item.unitPrice)} each</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Payment">
        <dl className="flex flex-col gap-1">
          <Row label="Tickets and items" value={formatMoney(order.subtotal)} />
          {order.discount.amountMinor > 0 && (
            <Row
              label={`Promo code ${order.promoCode ?? ''}`.trim()}
              value={`−${formatMoney(order.discount)}`}
            />
          )}
          <Row label="Booking fee" value={formatMoney(order.bookingFee)} />
          <Row isStrong label="Buyer paid" value={formatMoney(order.total)} />
          {order.refunded.amountMinor > 0 && (
            <Row label="Refunded" value={`−${formatMoney(order.refunded)}`} />
          )}
          <Row label="TicketPulse fee" value={formatMoney(order.platformFee)} />
          <Row isStrong label="You receive" value={formatMoney(order.organiserReceives)} />
          <Row label="VAT included" value={formatMoney(order.vat)} />
        </dl>
        <p className="text-xs text-muted">
          {order.paymentIntentId
            ? 'You receive this before Stripe’s processing fee.'
            : order.kind === 'GUEST'
              ? 'From the guest list, so nobody paid.'
              : 'A free order, so nothing went through Stripe.'}
        </p>
      </Section>

      {order.refunds.length > 0 && (
        <Section title="Refunds">
          <ul className="flex flex-col gap-3 text-sm">
            {order.refunds.map((refund) => (
              <li key={refund.id} className="flex flex-col gap-0.5">
                <span className="flex justify-between gap-4">
                  <span className="min-w-0">
                    {formatMoney(refund.amount)},{' '}
                    {REFUND_STATUS_LABELS[refund.status].toLowerCase()}
                  </span>
                  <span className="shrink-0 text-xs text-muted">
                    {formatDateTime(refund.createdAt, { timeZone: order.timezone })}
                  </span>
                </span>
                <span className="text-xs text-muted">
                  {REFUND_REASON_LABELS[refund.reason]}, by {refund.actorName}
                </span>
                {refund.failureReason && (
                  <span className="text-xs text-danger">{refund.failureReason}</span>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {answers.length > 0 && (
        <Section title="Answers">
          <Answers answers={answers} />
        </Section>
      )}

      {health.length > 0 && (
        <Section
          action={
            <Chip color="warning" size="sm" variant="soft">
              Health data
            </Chip>
          }
          title="Access and dietary needs"
        >
          <Answers answers={health} />
          <p className="text-xs text-muted">
            Only owners, admins and event managers see this. It’s deleted 30 days after the event.
          </p>
        </Section>
      )}

      <Section title="Tickets">
        {tickets.length === 0 ? (
          <p className="text-sm text-muted">No tickets have been issued for this order.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-sm">
            {tickets.map((ticket) => {
              const { id, name, manualCode, status, holderName } = ticket;

              return (
                <li key={id} className="flex items-start justify-between gap-4">
                  <span className="min-w-0">
                    {name}
                    <span className="block text-xs break-words text-muted">
                      {holderName}
                      {ticket.attendeeEmail && `, ${ticket.attendeeEmail}`}
                      {ticket.attendeeEmailedAt && ', emailed'}
                      {ticket.admittedAt &&
                        `, let in ${formatDateTime(ticket.admittedAt, { timeZone: order.timezone })}`}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs">
                      {status === 'VALID' ? manualCode : `${manualCode} (void)`}
                    </span>
                    {status === 'VALID' && (
                      <Button
                        aria-label={`Edit the holder of ticket ${manualCode}`}
                        isIconOnly
                        size="sm"
                        variant="ghost"
                        onPress={() => {
                          onEditTicket(id);
                        }}
                      >
                        <Pencil aria-hidden />
                      </Button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title="Timeline">
        <OrderTimeline
          currency={order.total.currency}
          events={order.timeline}
          timeZone={order.timezone}
        />
      </Section>
    </div>
  );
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
