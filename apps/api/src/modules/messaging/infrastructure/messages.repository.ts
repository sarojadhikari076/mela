import type { CurrencyCode, PhoneChannel } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

export type MessagePurpose = 'CODE' | 'TICKETS' | 'RESEND';

export type NewMessage = {
  organizationId: string;
  eventId: string;
  currency: CurrencyCode;
  channel: PhoneChannel;
  purpose: MessagePurpose;
  orderId: string | null;
  checkoutId: string | null;
  provider: string;
};

type SentMessage = { segments: number; chargeMinor: number; reference: string | null; at: Date };

export type MessageTotals = { sent: number; failed: number; segments: number; chargeMinor: number };

/**
 * The record of every paid message, written before the gateway is asked and settled after it
 * answers, so a message is charged only once it was accepted and never sent twice by a retry.
 */
@Injectable()
export class MessagesRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantPrisma: TenantPrismaService,
  ) {}

  /**
   * Null when this order's tickets already went on this channel, which the partial unique index
   * `message_order_tickets_once` decides, so two workers can't both send them.
   */
  async createPending(message: NewMessage): Promise<string | null> {
    try {
      const { id } = await this.prisma.message.create({ data: message, select: { id: true } });

      return id;
    } catch (error) {
      if (isUniqueViolation(error)) {
        return null;
      }

      throw error;
    }
  }

  async markSent(id: string, { segments, chargeMinor, reference, at }: SentMessage): Promise<void> {
    await this.prisma.message.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'SENT', segments, chargeMinor, providerReference: reference, sentAt: at },
    });
  }

  async markFailed(id: string, failure: string): Promise<void> {
    await this.prisma.message.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'FAILED', failure: failure.slice(0, 200) },
    });
  }

  /** Nothing reached the gateway, so the row goes and a retry can send it afresh. */
  async remove(id: string): Promise<void> {
    await this.prisma.message.deleteMany({ where: { id, status: 'PENDING' } });
  }

  /** What an event's paid messages have cost so far, in the tenant's own scope. */
  async totalsFor(eventId: string): Promise<MessageTotals> {
    const rows = await this.tenantPrisma.client.message.groupBy({
      by: ['status'],
      where: { eventId },
      _count: { _all: true },
      _sum: { segments: true, chargeMinor: true },
    });
    const sent = rows.find(({ status }) => status === 'SENT');

    return {
      sent: sent?._count._all ?? 0,
      failed: rows.find(({ status }) => status === 'FAILED')?._count._all ?? 0,
      segments: sent?._sum.segments ?? 0,
      chargeMinor: sent?._sum.chargeMinor ?? 0,
    };
  }
}
