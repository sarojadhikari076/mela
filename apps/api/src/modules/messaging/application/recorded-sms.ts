import { smsSegments } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { SmsNotSentError, SmsSender } from '#core/sms/sms-sender.js';
import { Clock } from '#core/time/clock.js';

import {
  MessagesRepository,
  type MessageToRecord,
  type WithNewMessage,
} from '../infrastructure/messages.repository.js';

/** A number already read as textable, `+9779812345678`, the text, and a tag for Mailpit. */
export type OutgoingText = { to: string; text: string; tag: string };

/**
 * `SENT` was accepted; `REFUSED` reached no phone; `ALREADY_SENT` means it went before (an order's
 * tickets on this channel, or a booking's text with this key), so nothing was sent again.
 */
export type MessageOutcome = 'SENT' | 'REFUSED' | 'ALREADY_SENT';

/**
 * Sends a text and records it, whoever pays for it (decisions 448 and 721). The row is written
 * before the gateway is asked, so a message is sent at most once: a duplicate costs Mela and
 * confuses the person, and a missing one can be resent.
 *
 * - The gateway accepts it: the row is `SENT` with its segments.
 * - It refuses the number: `FAILED`, and not retried.
 * - Nothing reached it: the row goes and the error is thrown, so the job tries again.
 * - Anything else, such as a timeout: the row stays `PENDING` and the error is thrown. The
 *   gateway may have sent it, so a retry finds the row and sends nothing.
 *
 * A retry finds the row only where a unique index names the message: an order's first tickets
 * (`message_order_tickets_once`), a resend by the job that sent it (`message_order_once`), and
 * every booking text, by its key (`message_booking_once`). Codes are new each time, by design.
 */
@Injectable()
export class RecordedSms {
  constructor(
    private readonly messages: MessagesRepository,
    private readonly sms: SmsSender,
    private readonly clock: Clock,
  ) {}

  /** `withNew` runs with the row when it is new, before the gateway is asked; see the repository. */
  async send(
    message: MessageToRecord,
    { to, text, tag }: OutgoingText,
    withNew?: WithNewMessage,
  ): Promise<MessageOutcome> {
    const provider = this.sms.providerFor(to);

    if (provider === null) {
      return 'REFUSED';
    }

    const id = await this.messages.createPending({ ...message, provider }, withNew);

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

      return 'SENT';
    } catch (error) {
      if (error instanceof SmsNotSentError) {
        await this.messages.remove(id);
      }

      throw error;
    }
  }
}
