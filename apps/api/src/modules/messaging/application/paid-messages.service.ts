import { smsSegments, type PhoneChannel } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { SmsNotSentError, SmsSender } from '#core/sms/sms-sender.js';
import { Clock } from '#core/time/clock.js';

import { OrganizationLimits } from '../../platform-settings/index.js';
import { MessagesRepository, type MessagePurpose } from '../infrastructure/messages.repository.js';

export type PaidMessage = {
  organizationId: string;
  eventId: string;
  channel: PhoneChannel;
  purpose: MessagePurpose;
  /** The order its tickets are for, or the checkout a code is for. */
  orderId?: string;
  checkoutId?: string;
  /** A number already read as textable, `+9779812345678`. */
  to: string;
  text: string;
  /** What kind of message, for filtering in Mailpit. */
  tag: string;
};

/**
 * `SENT` was accepted; `REFUSED` reached no phone; `ALREADY_SENT` means this order's tickets went
 * on this channel before, so nothing was sent again.
 */
export type PaidMessageOutcome = 'SENT' | 'REFUSED' | 'ALREADY_SENT';

/**
 * Sends a message on a channel the buyer paid for (decision 453), and records it. The row is
 * written before the gateway is asked, so a message is sent at most once: a duplicate costs Mela
 * and confuses a buyer, and a missing one can be resent (decision 448).
 *
 * - The gateway accepts it: the row is `SENT` with its segments.
 * - It refuses the number: `FAILED`, and not retried.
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
    private readonly limits: OrganizationLimits,
  ) {}

  async send(message: PaidMessage): Promise<PaidMessageOutcome> {
    const { organizationId, eventId, channel, purpose, to, text, tag } = message;
    const provider = this.sms.providerFor(to);

    if (provider === null) {
      return 'REFUSED';
    }

    const id = await this.messages.createPending({
      organizationId,
      eventId,
      channel,
      purpose,
      orderId: message.orderId ?? null,
      checkoutId: message.checkoutId ?? null,
      provider,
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

      await this.messages.markSent(id, {
        segments: smsSegments(text),
        reference: result.reference,
        at: this.clock.now(),
      });
      // Counted once sent, never refused here: the buyer has paid (decision 497).
      await this.limits.recordDaily(organizationId, 'smsPerDay', 1);

      return 'SENT';
    } catch (error) {
      if (error instanceof SmsNotSentError) {
        await this.messages.remove(id);
      }

      throw error;
    }
  }
}
