import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import type { OrderRecord } from '../../orders/index.js';
import { TicketKeys } from '../application/ticket-keys.js';
import { attendeeFields, newManualCode, type TicketPlace } from '../domain/order-tickets.js';

/** Data access only. `TicketIssuer` owns the transactions and the order timeline entries. */
@Injectable()
export class TicketsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly keys: TicketKeys,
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

  /**
   * Marks an order's tickets as changed without changing one, so a door phone picks the new
   * details up in its next manifest delta. Called when the name on a guest's order is edited: the
   * name is on the order, but what a gate holds is the ticket.
   */
  async touch(transaction: Prisma.TransactionClient, orderId: string, now: Date): Promise<void> {
    await transaction.issuedTicket.updateMany({ where: { orderId }, data: { updatedAt: now } });
  }

  /** Tickets still owed an email, which are only ones that work. */
  listForAttendeeEmail(orderId: string) {
    return this.prisma.issuedTicket.findMany({
      where: { orderId, status: 'VALID', attendeeEmailRequested: true, attendeeEmailSentAt: null },
      orderBy: [{ orderItemId: 'asc' }, { position: 'asc' }],
    });
  }

  async markEmailed(
    transaction: Prisma.TransactionClient,
    ids: readonly string[],
    now: Date,
  ): Promise<void> {
    await transaction.issuedTicket.updateMany({
      where: { id: { in: [...ids] } },
      data: { attendeeEmailSentAt: now },
    });
  }

  /**
   * An item and a position are unique together, so `skipDuplicates` makes a repeat harmless: a
   * row already there isn't counted, and a row skipped for a clashing manual code is simply still
   * missing on the next pass. Returns how many landed.
   */
  async insert(
    transaction: Prisma.TransactionClient,
    order: OrderRecord,
    missing: readonly TicketPlace[],
  ): Promise<number> {
    const { id: orderId, organizationId, eventId } = order;
    const { count } = await transaction.issuedTicket.createMany({
      data: missing.map(({ item, position }) => ({
        organizationId,
        eventId,
        orderId,
        orderItemId: item.id,
        position,
        name: item.nameSnapshot,
        manualCode: newManualCode(),
        keyId: this.keys.currentKeyId,
        ...attendeeFields(order, item.attendees, position),
      })),
      skipDuplicates: true,
    });

    return count;
  }
}
