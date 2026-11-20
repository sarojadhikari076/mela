import type { PhoneChannel } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import type { SmsProvider } from '#core/sms/sms-sender.js';

export type EventMessagePurpose = 'CODE' | 'TICKETS' | 'RESEND';
export type BookingMessagePurpose =
  'RECEIPT' | 'REMINDER' | 'WAITLIST' | 'QUOTE' | 'QUOTE_CODE' | 'INVITE';

/**
 * What a message is about (decision 721): an event, with the checkout a code went to or the order
 * whose tickets did, or a venue's booking. `message_belongs` holds the same in the database.
 */
export type MessageSubject =
  | {
      eventId: string;
      purpose: EventMessagePurpose;
      orderId: string | null;
      checkoutId: string | null;
      /** Names an order's text, such as a resend by the job sending it (`message_order_once`). */
      sendKey?: string | null;
    }
  | { bookingId: string; purpose: BookingMessagePurpose; sendKey: string };

/** A message to record, before the gateway it goes through is known. */
export type MessageToRecord = MessageSubject & { organizationId: string; channel: PhoneChannel };

export type NewMessage = MessageToRecord & { provider: SmsProvider };

/**
 * Run with a new message's row, in its transaction, such as taking one of the day's texts. If it
 * throws, the row goes with it.
 */
export type WithNewMessage = (transaction: Prisma.TransactionClient) => Promise<unknown>;

/** A venue's texts about its bookings, counted on its plan (decision 721). */
export type BookingTexts = { texts: number; segments: number };

type SentMessage = { segments: number; reference: string | null; at: Date };

/**
 * The record of every message Mela texts about an event or a booking, written before the gateway
 * is asked and settled after it answers, so a retry never sends one twice, and Mela can see what
 * it spends.
 */
@Injectable()
export class MessagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Null when this message went before: an order's tickets on this channel
   * (`message_order_tickets_once`), an order's text with this key (`message_order_once`), or a
   * booking's text with this key (`message_booking_once`).
   * The partial unique indexes decide it, so two workers can't both send one. `withNew` runs only
   * for a row that is new, in its transaction.
   */
  async createPending(message: NewMessage, withNew?: WithNewMessage): Promise<string | null> {
    try {
      if (!withNew) {
        return (await this.prisma.message.create({ data: message, select: { id: true } })).id;
      }

      // A unique violation aborts a transaction, so it is caught out here, after the rollback.
      return await this.prisma.$transaction(async (transaction) => {
        const { id } = await transaction.message.create({ data: message, select: { id: true } });

        await withNew(transaction);

        return id;
      });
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

  /**
   * What the gateway accepted about an organisation's bookings since then: texts and segments.
   * A text left `PENDING` by a gateway that timed out may have gone too; it isn't counted.
   */
  async bookingTextsSince(organizationId: string, since: Date): Promise<BookingTexts> {
    const { _count, _sum } = await this.prisma.message.aggregate({
      where: {
        organizationId,
        bookingId: { not: null },
        status: 'SENT',
        createdAt: { gte: since },
      },
      _count: { _all: true },
      _sum: { segments: true },
    });

    return { texts: _count._all, segments: _sum.segments ?? 0 };
  }
}
