'use client';

import {
  Chip,
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
} from '@heroui/react';
import type { OrderSummary } from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import type { Route } from 'next';

import { TextLink } from '../text-link';
import { ORDER_STATUS_LABELS } from './order-labels';

/** Formatted on the server, because browsers name timezones differently. */
export type OrderRow = OrderSummary & { when: string };

const SMALL_UP = 'hidden sm:table-cell';

export function OrdersTable({ eventId, orders }: { eventId: string; orders: OrderRow[] }) {
  return (
    <TableRoot>
      <TableScrollContainer>
        <TableContent aria-label="Orders">
          <TableHeader>
            <TableColumn isRowHeader>Order</TableColumn>
            <TableColumn>Buyer</TableColumn>
            <TableColumn className={SMALL_UP}>Items</TableColumn>
            <TableColumn>Total</TableColumn>
            <TableColumn className={SMALL_UP}>Status</TableColumn>
            <TableColumn className={SMALL_UP}>Paid</TableColumn>
          </TableHeader>
          <TableBody>
            {orders.map(({ id, code, buyerName, email, itemCount, total, status, when }) => (
              <TableRow key={id} id={id}>
                <TableCell>
                  <TextLink href={`/events/${eventId}/orders/${id}` as Route}>{code}</TextLink>
                </TableCell>
                <TableCell>
                  {buyerName}
                  <span className="block text-xs break-all text-muted">{email}</span>
                </TableCell>
                <TableCell className={SMALL_UP}>{itemCount}</TableCell>
                <TableCell>{formatMoney(total)}</TableCell>
                <TableCell className={SMALL_UP}>
                  <Chip size="sm" variant="soft">
                    {ORDER_STATUS_LABELS[status]}
                  </Chip>
                </TableCell>
                <TableCell className={`whitespace-nowrap text-muted ${SMALL_UP}`}>{when}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContent>
      </TableScrollContainer>
    </TableRoot>
  );
}
