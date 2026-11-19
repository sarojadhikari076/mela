'use client';

import { Pencil } from '@gravity-ui/icons';
import { Chip, Heading, Link, Paragraph } from '@heroui/react';
import type { OrderDetail } from '@mela/contracts';
import { formatDateTimeIn, formatMoney } from '@mela/i18n';
import { Breakable, IconButton, onOffTone, STATUS_TONES, StatusChip } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { OrderInvoice } from './order-invoice';
import { OrderTimeline } from './order-timeline';
import { paymentNote } from './payment-note';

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
      {/* One wrapping row: the action moves under the title only when they don't fit (905). */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Heading level={3} className="min-w-0 grow basis-40 text-sm font-semibold">
          {title}
        </Heading>
        <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2 empty:hidden">
          {action}
        </div>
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
  organizationId: string;
  order: OrderDetail;
  health: Answer[];
  onEditTicket: (ticketId: string) => void;
};

export function OrderDetails({ organizationId, order, health, onEditTicket }: OrderDetailsProps) {
  const t = useTranslations('orderDetail');
  const tOrder = useTranslations('order');
  const language = useLocale();
  const zone = { timeZone: order.timezone, language };
  const { address, phone, tickets, items, answers } = order;

  const status =
    order.kind === 'GUEST' ? (
      <StatusChip tone={onOffTone(order.status !== 'CANCELLED')}>
        {order.status === 'CANCELLED' ? t('revokedGuest') : t('guest')}
      </StatusChip>
    ) : (
      <StatusChip tone={STATUS_TONES.order[order.status]}>
        {tOrder(`status.${order.status}`)}
      </StatusChip>
    );

  return (
    <div className="flex flex-col gap-4">
      {/*
        **What this order is, in one glance.** A drawer is opened to find out what an order came
        to and whether it went through, so those two lead and the breakdown follows, rather than
        the total sitting among Payment's lines told apart only by being bold.
      */}
      <header className="flex flex-col gap-0.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="font-display text-2xl font-semibold tabular-nums">
            {formatMoney(order.total)}
          </span>
          <span className="flex items-center gap-1">
            {order.doorPayment && (
              <Chip size="sm" variant="soft">
                {t('boxOffice')}
              </Chip>
            )}
            {status}
          </span>
        </div>
        <Paragraph size="sm" className="text-muted">
          {t('youReceiveAmount', { amount: formatMoney(order.organiserReceives) })}
          {order.refunded.amountMinor > 0 &&
            t('refundedSuffix', { amount: formatMoney(order.refunded) })}
        </Paragraph>
      </header>

      <Section title={order.kind === 'GUEST' ? t('guest') : t('buyer')}>
        <div className="flex flex-col text-sm">
          <span className="font-medium">{order.buyerName}</span>
          {order.email && (
            <Link href={`mailto:${order.email}`}>
              <Breakable value={order.email} />
            </Link>
          )}
          {phone && <span>{phone}</span>}
          {address.length > 0 && (
            <address className="pt-1 text-muted not-italic">{address.join(', ')}</address>
          )}
        </div>
        <Paragraph size="xs" className="text-muted">
          {order.email
            ? order.isEmailed
              ? t('emailSent')
              : t('emailNotSent')
            : order.phoneChannel
              ? t('noEmail')
              : t('noContact')}
        </Paragraph>
        {order.phoneChannel && order.isPhoneVerified && (
          <Paragraph size="xs" className="text-muted">
            {t('ticketsBySms')}
          </Paragraph>
        )}
      </Section>

      <Section title={t('items')}>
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
              <span className="shrink-0 tabular-nums">
                {t('each', { price: formatMoney(item.unitPrice) })}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t('payment')}>
        <dl className="flex flex-col gap-1">
          <Row label={t('ticketsAndItems')} value={formatMoney(order.subtotal)} />
          {order.discount.amountMinor > 0 && (
            <Row
              label={t('promoCode', { code: order.promoCode ?? '' }).trim()}
              tone="minus"
              value={`−${formatMoney(order.discount)}`}
            />
          )}
          <Row label={t('bookingFee')} value={formatMoney(order.bookingFee)} />
          {/* The buyer's own, for their tickets by SMS, and Mela's: it is inside Mela's fee below. */}
          {order.messageFee.amountMinor > 0 && (
            <Row label={t('messageFee')} value={formatMoney(order.messageFee)} />
          )}
          <Row label={t('buyerPaid')} tone="total" value={formatMoney(order.total)} />
          {order.refunded.amountMinor > 0 && (
            <Row label={t('refunded')} tone="minus" value={`−${formatMoney(order.refunded)}`} />
          )}
          {/* A subtraction, written as one: these are the lines between what the buyer paid and
              what reaches the organiser, and a plain figure makes them look like additions. */}
          <Row
            label={t(order.messageFee.amountMinor > 0 ? 'melaFeeWithSms' : 'melaFee')}
            tone="minus"
            value={`−${formatMoney(order.platformFee)}`}
          />
          <Row label={t('youReceive')} tone="total" value={formatMoney(order.organiserReceives)} />
          <Row label={t('vatIncluded')} value={formatMoney(order.vat)} />
        </dl>
        <Paragraph size="xs" className="text-muted">
          {paymentNote(order, t)}
        </Paragraph>
        {order.invoice && (
          <OrderInvoice
            code={order.code}
            invoice={order.invoice}
            orderId={order.id}
            organizationId={organizationId}
          />
        )}
      </Section>

      {order.refunds.length > 0 && (
        <Section title={t('refunds')}>
          <ul className="flex flex-col gap-3 text-sm">
            {order.refunds.map((refund) => (
              <li key={refund.id} className="flex flex-col gap-0.5">
                <span className="flex justify-between gap-4">
                  <span className="min-w-0">
                    {t('refundLine', { amount: formatMoney(refund.amount), status: refund.status })}
                    {refund.byHand && refund.status === 'PENDING' && (
                      <span className="block text-xs text-muted">{t('refundByHand')}</span>
                    )}
                  </span>
                  <span className="shrink-0 text-xs text-muted">
                    {formatDateTimeIn(refund.createdAt, zone)}
                  </span>
                </span>
                <span className="text-xs text-muted">
                  {t('refundBy', {
                    reason: tOrder(`refundReason.${refund.reason}`),
                    name: refund.actorName,
                  })}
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
        <Section title={t('answers')}>
          <Answers answers={answers} />
        </Section>
      )}

      {health.length > 0 && (
        <Section
          action={<StatusChip tone="attention">{t('healthData')}</StatusChip>}
          title={t('accessNeeds')}
        >
          <Answers answers={health} />
          <Paragraph size="xs" className="text-muted">
            {t('healthNote')}
          </Paragraph>
        </Section>
      )}

      <Section title={t('tickets')}>
        {tickets.length === 0 ? (
          <Paragraph size="sm" className="text-muted">
            {t('noTickets')}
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
                      {ticket.attendeeEmailedAt && t('emailed')}
                      {ticket.admittedAt &&
                        t('letIn', { when: formatDateTimeIn(ticket.admittedAt, zone) })}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs">
                      {status === 'VALID' ? manualCode : t('void', { code: manualCode })}
                    </span>
                    {status === 'VALID' && (
                      <IconButton
                        icon={Pencil}
                        label={t('editHolder', { code: manualCode })}
                        size="sm"
                        variant="ghost"
                        onPress={() => {
                          onEditTicket(id);
                        }}
                      />
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title={t('timeline')}>
        <OrderTimeline
          currency={order.total.currency}
          events={order.timeline}
          timeZone={order.timezone}
        />
      </Section>
    </div>
  );
}
