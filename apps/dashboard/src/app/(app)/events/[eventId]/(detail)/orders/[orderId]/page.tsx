import { CardContent, CardHeader, CardRoot, CardTitle, Chip, Paragraph } from '@heroui/react';
import { formatDateTime, formatMoney } from '@ticketpulse/i18n';
import type { Metadata, Route } from 'next';
import { notFound } from 'next/navigation';

import {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
} from '../../../../../../../components/orders/order-labels';
import { PageHeader } from '../../../../../../../components/shell/page-header';
import { BackLink } from '../../../../../../../components/action-link';
import { getActiveMembership, getEvent, getOrder } from '../../../../../../../lib/session';

export const metadata: Metadata = { title: 'Order · TicketPulse' };

function Row({ label, value, isStrong }: { label: string; value: string; isStrong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${isStrong ? 'font-semibold' : ''}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default async function OrderPage({
  params,
}: {
  params: Promise<{ eventId: string; orderId: string }>;
}) {
  const { eventId, orderId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));
  const order = organization && event && (await getOrder(organization.id, eventId, orderId));

  if (!event || !order) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-6">
      <BackLink href={`/events/${eventId}/orders` as Route}>All orders</BackLink>
      <PageHeader
        title={order.code}
        description={`${order.buyerName}, ${formatDateTime(order.paidAt, { timeZone: event.timezone })}`}
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <CardRoot>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle>Buyer</CardTitle>
            <Chip color={ORDER_STATUS_COLORS[order.status]} size="sm" variant="soft">
              {ORDER_STATUS_LABELS[order.status]}
            </Chip>
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <Paragraph>{order.buyerName}</Paragraph>
            <Paragraph className="break-all">{order.email}</Paragraph>
            {order.phone && <Paragraph>{order.phone}</Paragraph>}
            {order.address.length > 0 && (
              <address className="text-sm text-muted not-italic">
                {order.address.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </address>
            )}
            <Paragraph size="sm">
              {order.isEmailed ? 'Confirmation email sent' : 'Confirmation email not sent yet'}
            </Paragraph>
          </CardContent>
        </CardRoot>
        <CardRoot>
          <CardHeader>
            <CardTitle>Payment</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-1">
              <Row label="Tickets and items" value={formatMoney(order.subtotal)} />
              <Row label="Booking fee" value={formatMoney(order.bookingFee)} />
              <Row isStrong label="Buyer paid" value={formatMoney(order.total)} />
              <Row label="TicketPulse fee" value={formatMoney(order.platformFee)} />
              <Row isStrong label="You receive" value={formatMoney(order.organiserReceives)} />
              <Row label="VAT included" value={formatMoney(order.vat)} />
            </dl>
            <Paragraph className="pt-2" size="sm">
              {order.paymentIntentId
                ? 'You receive this before Stripe’s processing fee.'
                : 'A free order, so nothing went through Stripe.'}
            </Paragraph>
          </CardContent>
        </CardRoot>
        <CardRoot>
          <CardHeader>
            <CardTitle>Items</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2">
              {order.items.map(({ id, name, choices, quantity, unitPrice }) => (
                <li key={id} className="flex justify-between gap-4">
                  <span>
                    {quantity} × {name}
                    {choices.length > 0 && (
                      <span className="block text-sm text-muted">{choices.join(', ')}</span>
                    )}
                  </span>
                  <span className="shrink-0">{formatMoney(unitPrice)} each</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </CardRoot>
        <CardRoot>
          <CardHeader>
            <CardTitle>Tickets</CardTitle>
          </CardHeader>
          <CardContent>
            {order.tickets.length === 0 ? (
              <Paragraph>No tickets have been issued for this order.</Paragraph>
            ) : (
              <ul className="flex flex-col gap-2">
                {order.tickets.map(({ id, name, manualCode, status }) => (
                  <li key={id} className="flex justify-between gap-4">
                    <span>{name}</span>
                    <span className="font-mono text-sm">
                      {status === 'VALID' ? manualCode : `${manualCode} (void)`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </CardRoot>
      </div>
    </div>
  );
}
