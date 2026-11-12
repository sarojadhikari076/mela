import type { PhoneChannel } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import type { SmsProvider } from '#core/sms/sms-sender.js';

export type MessagePurpose = 'CODE' | 'TICKETS' | 'RESEND';

export type NewMessage = {
  organizationId: string;
  eventId: string;
  channel: PhoneChannel;
  purpose: MessagePurpose;
  orderId: string | null;
  checkoutId: string | null;
  provider: SmsProvider;
};

type SentMessage = { segments: number; reference: string | null; at: Date };

/**
 * The record of every message Mela texts about an event, written before the gateway is asked and
 * settled after it answers, so a retry never sends one twice, and Mela can see what it spends.
 */
@Injectable()
export class MessagesRepository {
  constructor(private readonly prisma: PrismaService) {}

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

  async markSent(id: string, { segments, reference, at }: SentMessage): Promise<void> {
    await this.prisma.message.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'SENT', segments, providerReference: reference, sentAt: at },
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

  /** Resends of an order's tickets that weren't refused, which Mela pays for and caps. */
  countResends(orderId: string, channel: PhoneChannel): Promise<number> {
    return this.prisma.message.count({
      where: { orderId, channel, purpose: 'RESEND', status: { not: 'FAILED' } },
    });
  }
}
