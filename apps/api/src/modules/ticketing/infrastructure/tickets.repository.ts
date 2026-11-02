import { randomInt } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { PrismaService } from '../../../core/database/prisma.service.js';
import { OrdersRepository, type OrderRecord } from '../../orders/index.js';
import { CURRENT_KEY_ID } from '../domain/ticket-credential.js';

const ADMISSION = 'ADMISSION';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;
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

export function ticketCount(order: OrderRecord): number {
  return wanted(order).length;
}

@Injectable()
export class TicketsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersRepository,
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
   * Safe to repeat, because a ticket's item and position are unique. Rows skipped for a clashing
   * manual code are simply still missing on the next pass.
   */
  async issue(order: OrderRecord): Promise<void> {
    const { id: orderId, organizationId, eventId } = order;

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
    }

    throw new Error(`Could not issue every ticket for order ${orderId}`);
  }
}
