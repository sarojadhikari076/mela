'use client';

import { Pencil } from '@gravity-ui/icons';
import { Button, Chip, Heading, Link, Paragraph } from '@heroui/react';
import { ORDER_STATUS_LABELS, type OrderDetail } from '@mela/contracts';
import { formatDateTime, formatMoney } from '@mela/i18n';
import { Breakable } from '@mela/ui';
import type { ReactNode } from 'react';

import {
  ORDER_STATUS_COLORS,
  REFUND_REASON_LABELS,
  REFUND_STATUS_LABELS,
} from '../../lib/labels/order-labels';

import { OrderTimeline } from './order-timeline';

/** One of the buyer's answers to a question the event asked, such as a T-shirt size. */
type Answer = { question: string; answer: string };

/**
 * Everything the drawer shows about one order: the buyer, what they paid, the items with their
 * answers, the tickets, any refunds, and the timeline. The drawer itself only loads it and decides
 * which view is on top, which is why these are two files.
 */
export type SectionProps = {
  title: string;
  action?: ReactNode;
  children: ReactNode;
};

function Section({ title, action, children }: SectionProps) {
  return (
    <section className="flex flex-col gap-2 border-t border-separator pt-4">
      <div className="flex items-center justify-between gap-3">
        <Heading level={3} className="text-sm font-semibold">
          {title}
        </Heading>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * A line of the payment breakdown.
 *
 * `total` is a figure the lines above it add up to, so it carries a rule and the weight; `minus`
 * is money going the other way and is written as one. Seven lines set identically, with two of
 * them bold, is a list to read rather than a sum to follow -- the rules say where each sum ends
 * and the signs say which way each line goes.
 */
export type RowProps = { label: string; value: string; tone?: 'plain' | 'total' | 'minus' };

function Row({ label, value, tone = 'plain' }: RowProps) {
  const isTotal = tone === 'total';

  return (
    <div
      className={`flex justify-between gap-4 text-sm ${isTotal ? 'mt-1 border-t border-separator pt-2 font-semibold' : ''}`}
    >
      <dt className={isTotal ? '' : 'text-muted'}>{label}</dt>
      <dd className={`tabular-nums ${tone === 'minus' ? 'text-muted' : ''}`}>{value}</dd>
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

export function OrderDetails({ order, health, onEditTicket }: OrderDetailsProps) {
  const { address, phone, tickets, items, answers } = order;

  const status =
    order.kind === 'GUEST' ? (
      <Chip color={order.status === 'CANCELLED' ? 'default' : 'success'} size="sm" variant="soft">
        {order.status === 'CANCELLED' ? 'Revoked guest' : 'Guest'}
      </Chip>
    ) : (
      <Chip color={ORDER_STATUS_COLORS[order.status]} size="sm" variant="soft">
        {ORDER_STATUS_LABELS[order.status]}
      </Chip>
    );

  return (
    <div className="flex flex-col gap-4">
      {/*
        **What this order is, in one glance.** The figure was the fourth of seven identical lines
        in Payment, told apart only by being bold; a drawer is opened to find out what an order
        came to and whether it went through, so those two lead and the breakdown follows.
      */}
      <header className="flex flex-col gap-0.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="font-display text-2xl font-semibold tabular-nums">
            {formatMoney(order.total)}
          </span>
          {status}
        </div>
        <Paragraph size="sm" className="text-muted">
          You receive {formatMoney(order.organiserReceives)}
          {order.refunded.amountMinor > 0 && ` · ${formatMoney(order.refunded)} refunded`}
        </Paragraph>
      </header>

      <Section title={order.kind === 'GUEST' ? 'Guest' : 'Buyer'}>
        <div className="flex flex-col text-sm">
          <span className="font-medium">{order.buyerName}</span>
          <Link href={`mailto:${order.email}`}>
            <Breakable value={order.email} />
          </Link>
          {phone && <span>{phone}</span>}
          {address.length > 0 && (
            <address className="pt-1 text-muted not-italic">{address.join(', ')}</address>
          )}
        </div>
        <Paragraph size="xs" className="text-muted">
          {order.isEmailed ? 'Confirmation email sent' : 'Confirmation email not sent yet'}
        </Paragraph>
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
              tone="minus"
              value={`−${formatMoney(order.discount)}`}
            />
          )}
          <Row label="Booking fee" value={formatMoney(order.bookingFee)} />
          <Row label="Buyer paid" tone="total" value={formatMoney(order.total)} />
          {order.refunded.amountMinor > 0 && (
            <Row label="Refunded" tone="minus" value={`−${formatMoney(order.refunded)}`} />
          )}
          {/* A subtraction, written as one: these are the lines between what the buyer paid and
              what reaches the organiser, and a plain figure made them look like additions. */}
          <Row label="Mela fee" tone="minus" value={`−${formatMoney(order.platformFee)}`} />
          <Row label="You receive" tone="total" value={formatMoney(order.organiserReceives)} />
          <Row label="VAT included" value={formatMoney(order.vat)} />
        </dl>
        <Paragraph size="xs" className="text-muted">
          {order.paymentIntentId
            ? 'You receive this before Stripe’s processing fee.'
            : order.kind === 'GUEST'
              ? 'From the guest list, so nobody paid.'
              : 'A free order, so nothing went through Stripe.'}
        </Paragraph>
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
          <Paragraph size="xs" className="text-muted">
            Only owners, admins and event managers see this. It’s deleted 30 days after the event.
          </Paragraph>
        </Section>
      )}

      <Section title="Tickets">
        {tickets.length === 0 ? (
          <Paragraph size="sm" className="text-muted">
            No tickets have been issued for this order.
          </Paragraph>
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
