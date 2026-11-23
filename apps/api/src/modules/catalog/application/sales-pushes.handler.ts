import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '#core/database/prisma.service.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { ORDER_PAID_TOPIC } from '../../orders/index.js';
import { writeStaffPushOnce } from '../../organizations/index.js';

import { SalesMoments } from './sales-moments.service.js';

const payloadSchema = z.object({ orderId: z.uuid() });

/**
 * An organiser hears of an event's first sale and of a ticket selling out on their phone
 * (decision 1016). Each is written once for what it is about, whatever retries the worker makes of
 * the order's other consumers: the first sale once per event, a sell-out once per pool at the size
 * it was. Whom it reaches, and in which words, is the staff push's to decide.
 */
@Injectable()
export class SalesPushesHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly moments: SalesMoments,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    this.registry.on(ORDER_PAID_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { orderId } = payloadSchema.parse(payload);
    const moment = await this.moments.of(orderId);

    if (!moment || (!moment.isFirstSale && moment.soldOut.length === 0)) {
      return;
    }

    const { organizationId, eventId, eventName } = moment;

    await this.prisma.$transaction(async (transaction) => {
      if (moment.isFirstSale) {
        await writeStaffPushOnce(transaction, `first-sale:${eventId}`, {
          kind: 'FIRST_SALE',
          organizationId,
          eventId,
          eventName,
        });
      }

      for (const { ticketName, poolKey } of moment.soldOut) {
        await writeStaffPushOnce(transaction, `sold-out:${poolKey}`, {
          kind: 'SOLD_OUT',
          organizationId,
          eventId,
          eventName,
          ticketName,
        });
      }
    });
  }
}
