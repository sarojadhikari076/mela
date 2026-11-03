import { randomInt } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { lineAttendeeSchema } from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';
import { z } from 'zod';

import { PrismaService } from '../../../core/database/prisma.service.js';
import { LivePublisher } from '../../../core/live/live.publisher.js';
import { OrdersRepository, type OrderRecord } from '../../orders/index.js';
import { CURRENT_KEY_ID } from '../domain/ticket-credential.js';

const ADMISSION = 'ADMISSION';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;
const attendeesSchema = z.array(lineAttendeeSchema);
const ATTEMPTS = 5;

function newManualCode(): string {
  return Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

function wanted({ items }: OrderRecord) {
  return items
    .filter(({ itemType }) => itemType === ADMISSION)
    .flatMap((item) =>
      Array.from({ length: item.quantity }, (_, position) => ({ item, position })),
    );
}

/** The buyer already gets every ticket, so naming themselves sends nothing extra. */
function attendeeFields({ email: buyerEmail }: OrderRecord, attendees: unknown, position: number) {
  const attendee = attendeesSchema.parse(attendees).find((line) => line.position === position);

  return {
    attendeeName: attendee?.name ?? '',
    attendeeEmail: attendee?.email ?? '',
    attendeeEmailRequested: !!attendee?.sendTicket && attendee.email !== buyerEmail,
  };
}

export function ticketCount(order: OrderRecord): number {
  return wanted(order).length;
}

@Injectable()
export class TicketsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersRepository,
    private readonly live: LivePublisher,
  ) {}

  listForOrder(orderId: string) {
    return this.prisma.issuedTicket.findMany({
      where: { orderId },
      orderBy: [{ orderItemId: 'asc' }, { position: 'asc' }],
    });
  }

  /** A void ticket stays on the order, so its history stays true. Leaving ids out voids them all. */
  async void(
    transaction: Prisma.TransactionClient,
    orderId: string,
    ticketIds?: readonly string[],
  ): Promise<void> {
    await transaction.issuedTicket.updateMany({
      where: { orderId, status: 'VALID', ...(ticketIds && { id: { in: [...ticketIds] } }) },
      data: { status: 'VOID' },
    });
  }

  /** Tickets still owed an email, which are only ones that work. */
  listForAttendeeEmail(orderId: string) {
    return this.prisma.issuedTicket.findMany({
      where: { orderId, status: 'VALID', attendeeEmailRequested: true, attendeeEmailSentAt: null },
      orderBy: [{ orderItemId: 'asc' }, { position: 'asc' }],
    });
  }

  /** With the timeline, so a sent ticket reads as sent and a repeat of the job sends nothing. */
  async markAttendeeEmailed(order: OrderRecord, ids: string[], to: string, now: Date) {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.issuedTicket.updateMany({
        where: { id: { in: ids } },
        data: { attendeeEmailSentAt: now },
      });
      await this.orders.recordEvent(transaction, {
        order,
        type: 'ATTENDEE_EMAILED',
        data: { to, count: String(ids.length) },
      });
    });

    this.live.publish(order.organizationId, { topic: 'orders', eventId: order.eventId });
  }

  /**
   * Safe to repeat, because a ticket's item and position are unique. Rows skipped for a clashing
   * manual code are simply still missing on the next pass.
   */
  async issue(order: OrderRecord): Promise<void> {
    const { id: orderId, organizationId, eventId } = order;

    // Such as a guest revoked before the worker reached them.
    if (order.status === 'CANCELLED') {
      return;
    }

    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      const issued = await this.listForOrder(orderId);
      const missing = wanted(order).filter(
        ({ item, position }) =>
          !issued.some((ticket) => ticket.orderItemId === item.id && ticket.position === position),
      );

      if (missing.length === 0) {
        return;
      }

      await this.prisma.$transaction(async (transaction) => {
        const { count } = await transaction.issuedTicket.createMany({
          data: missing.map(({ item, position }) => ({
            organizationId,
            eventId,
            orderId,
            orderItemId: item.id,
            position,
            name: item.nameSnapshot,
            manualCode: newManualCode(),
            keyId: CURRENT_KEY_ID,
            ...attendeeFields(order, item.attendees, position),
          })),
          skipDuplicates: true,
        });

        if (count > 0) {
          await this.orders.recordEvent(transaction, {
            order,
            type: 'TICKETS_ISSUED',
            data: { count: String(count) },
          });
        }
      });

      this.live.publish(organizationId, { topic: 'orders', eventId });
    }

    throw new Error(`Could not issue every ticket for order ${orderId}`);
  }
}
