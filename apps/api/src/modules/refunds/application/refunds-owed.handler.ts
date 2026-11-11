import { toCurrencyCode } from '@mela/contracts';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '#core/database/prisma.service.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { writeTeamNotice } from '../../organizations/index.js';
import { RefundRunsRepository } from '../infrastructure/refund-runs.repository.js';

const EVENT_CANCELLED_TOPIC = 'event.cancelled';

const cancelledSchema = z.object({ eventId: z.uuid(), organizationId: z.uuid() });

/**
 * Cancelling doesn't refund anyone (decision 203), so the people who can are told what's owed.
 * Without this, only the event's own page would say so, and buyers could wait for ever.
 */
@Injectable()
export class RefundsOwedHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly runs: RefundRunsRepository,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    this.registry.on(EVENT_CANCELLED_TOPIC, (payload) => this.onCancelled(payload));
  }

  /** Repeats are harmless: the event row is locked, and a notice already written is the answer. */
  async onCancelled(payload: unknown): Promise<void> {
    const { eventId, organizationId } = cancelledSchema.parse(payload);
    const owed = await this.runs.owedPayments(eventId);

    if (owed.amountMinor <= 0) {
      return;
    }

    await this.prisma.$transaction(async (transaction) => {
      const [event] = await transaction.$queryRaw<
        { name: string; slug: string; currency: string }[]
      >`
        SELECT name, slug, currency FROM event WHERE id = ${eventId}::uuid FOR UPDATE`;
      const already = await transaction.outboxEvent.count({
        where: {
          topic: 'team.notice',
          AND: [
            { payload: { path: ['kind'], equals: 'REFUNDS_OWED' } },
            { payload: { path: ['eventId'], equals: eventId } },
          ],
        },
      });

      if (!event || already > 0) {
        return;
      }

      await writeTeamNotice(transaction, {
        kind: 'REFUNDS_OWED',
        organizationId,
        eventId,
        eventSlug: event.slug,
        eventName: event.name,
        orders: owed.orders,
        amountMinor: owed.amountMinor,
        currency: toCurrencyCode(event.currency),
      });
    });
  }
}
