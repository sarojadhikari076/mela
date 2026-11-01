import { buttonVariants, Paragraph } from '@heroui/react';
import { listOrdersQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata, Route } from 'next';
import NextLink from 'next/link';
import { notFound } from 'next/navigation';

import { OrderSearch } from '../../../../../../components/orders/order-search';
import { OrdersTable } from '../../../../../../components/orders/orders-table';
import { EmptySection } from '../../../../../../components/shell/empty-section';
import { getActiveMembership, getEvent, getOrders } from '../../../../../../lib/session';

export const metadata: Metadata = { title: 'Orders · TicketPulse' };

const TITLE = 'Orders';
const DESCRIPTION = 'Everyone who has bought from this event.';

export default async function EventOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ q?: string; cursor?: string }>;
}) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

  // A hand-edited address falls back to the newest orders, not an error page.
  const parsed = listOrdersQuerySchema.safeParse(await searchParams);
  const { q, cursor } = parsed.success ? parsed.data : {};
  const orders = await getOrders(organization.id, eventId, {
    ...(q && { q }),
    ...(cursor && { cursor }),
  });

  if (!orders) {
    return (
      <EmptySection
        title={TITLE}
        description={DESCRIPTION}
        emptyTitle="Your role can't see orders"
        emptyHint="Ask your organisation's owner if you need access."
      />
    );
  }

  if (orders.items.length === 0 && !q && !cursor) {
    return (
      <EmptySection
        title={TITLE}
        description={DESCRIPTION}
        emptyTitle="No orders yet"
        emptyHint="Share your event link to start selling."
      />
    );
  }

  const base = `/events/${eventId}/orders`;
  const older = new URLSearchParams({
    ...(q && { q }),
    ...(orders.nextCursor && { cursor: orders.nextCursor }),
  });

  return (
    <div className="flex flex-col gap-4">
      <OrderSearch action={base} defaultValue={q ?? ''} />
      {orders.items.length === 0 ? (
        <Paragraph>No orders match that search.</Paragraph>
      ) : (
        <OrdersTable
          eventId={eventId}
          orders={orders.items.map((order) => ({
            ...order,
            when: formatDateTime(order.paidAt, { timeZone: event.timezone }),
          }))}
        />
      )}
      {orders.nextCursor && (
        <NextLink
          className={buttonVariants({ variant: 'secondary', className: 'self-start' })}
          href={`${base}?${older.toString()}` as Route}
        >
          Older orders
        </NextLink>
      )}
    </div>
  );
}
