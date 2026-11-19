import type { PhoneChannel } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { OrganizationLimits } from '../../platform-settings/index.js';
import type { EventMessagePurpose } from '../infrastructure/messages.repository.js';

import { RecordedSms, type MessageOutcome } from './recorded-sms.js';

export type PaidMessage = {
  organizationId: string;
  eventId: string;
  channel: PhoneChannel;
  purpose: EventMessagePurpose;
  /** The order its tickets are for, or the checkout a code is for. */
  orderId?: string;
  checkoutId?: string;
  /** A number already read as textable, `+9779812345678`. */
  to: string;
  text: string;
  /** What kind of message, for filtering in Mailpit. */
  tag: string;
  /** Names this text, so a retried job sends it once (`message_order_once`). */
  sendKey?: string;
};

export type PaidMessageOutcome = MessageOutcome;

/**
 * Sends a message about an event on a channel the buyer paid for (decision 453), sent at most
 * once and recorded as `RecordedSms` says. Counted towards the organisation's texts for the day
 * once sent, and never refused here: the buyer has paid (decision 497).
 */
@Injectable()
export class PaidMessages {
  constructor(
    private readonly recorded: RecordedSms,
    private readonly limits: OrganizationLimits,
  ) {}

  async send(message: PaidMessage): Promise<PaidMessageOutcome> {
    const { organizationId, eventId, channel, purpose, to, text, tag } = message;
    const outcome = await this.recorded.send(
      {
        organizationId,
        channel,
        eventId,
        purpose,
        orderId: message.orderId ?? null,
        checkoutId: message.checkoutId ?? null,
        sendKey: message.sendKey ?? null,
      },
      { to, text, tag },
    );

    if (outcome === 'SENT') {
      await this.limits.recordDaily(organizationId, 'smsPerDay', 1);
    }

    return outcome;
  }
}
