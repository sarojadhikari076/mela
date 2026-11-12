import { smsSegments, type CurrencyCode, type PhoneChannel } from '@mela/contracts';
import { messageCharge } from '@mela/pricing';
import { Injectable } from '@nestjs/common';

import { SmsNotSentError, SmsSender } from '#core/sms/sms-sender.js';
import { Clock } from '#core/time/clock.js';

import { MessagesRepository, type MessagePurpose } from '../infrastructure/messages.repository.js';

export type PaidMessage = {
  organizationId: string;
  eventId: string;
  /** The event's, which is what the organiser is charged in. */
  currency: CurrencyCode;
  channel: PhoneChannel;
  purpose: MessagePurpose;
  /** The order its tickets are for, or the checkout a code is for. */
  orderId?: string;
  checkoutId?: string;
  to: string;
  text: string;
  /** What kind of message, for filtering in Mailpit. */
  tag: string;
};

/**
 * `SENT` was accepted and charged; `REFUSED` reached no phone and costs nothing; `ALREADY_SENT`
 * means this order's tickets went on this channel before, so nothing was sent again.
 */
export type PaidMessageOutcome = 'SENT' | 'REFUSED' | 'ALREADY_SENT';

/**
 * Sends a message an organiser pays for, and records what it cost (decision 447). The row is
 * written before the gateway is asked: a paid message is sent at most once, because a duplicate
 * costs the organiser and a missing one can be resent (decision 448).
 *
 * - The gateway accepts it: the row is `SENT` with its segments and charge.
 * - It refuses the number: `FAILED`, free, and not retried.
 * - Nothing reached it: the row goes and the error is thrown, so the job tries again.
 * - Anything else, such as a timeout: the row stays `PENDING` and the error is thrown. The
 *   gateway may have sent it, so a retry finds the row and sends nothing.
 */
@Injectable()
export class PaidMessages {
  constructor(
    private readonly messages: MessagesRepository,
    private readonly sms: SmsSender,
    private readonly clock: Clock,
  ) {}

  async send(message: PaidMessage): Promise<PaidMessageOutcome> {
    const { organizationId, eventId, currency, channel, purpose, to, text, tag } = message;
    const id = await this.messages.createPending({
      organizationId,
      eventId,
      currency,
      channel,
      purpose,
      orderId: message.orderId ?? null,
      checkoutId: message.checkoutId ?? null,
      provider: this.sms.provider,
    });

    if (id === null) {
      return 'ALREADY_SENT';
    }

    try {
      const result = await this.sms.send({ to, text, tag });

      if (result.outcome === 'REFUSED') {
        await this.messages.markFailed(id, result.reason);

        return 'REFUSED';
      }

      const segments = smsSegments(text);

      await this.messages.markSent(id, {
        segments,
        chargeMinor: messageCharge(currency, channel, segments),
        reference: result.reference,
        at: this.clock.now(),
      });

      return 'SENT';
    } catch (error) {
      if (error instanceof SmsNotSentError) {
        await this.messages.remove(id);
      }

      throw error;
    }
  }
}
