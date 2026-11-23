import { Injectable } from '@nestjs/common';

import { OrganizationLimits } from '../../platform-settings/index.js';
import {
  MessagesRepository,
  type BookingMessagePurpose,
  type BookingTexts,
} from '../infrastructure/messages.repository.js';

import { RecipientAllowance } from './recipient-allowance.service.js';
import { RecordedSms, type MessageOutcome, type OutgoingText } from './recorded-sms.js';

type BookingMessage = OutgoingText & {
  organizationId: string;
  bookingId: string;
  purpose: BookingMessagePurpose;
  /**
   * Names this one text, such as `receipt:<id>` or `reminder:<instalment>:<due date>`. A second
   * send with the same key, a retried job's, sends nothing and answers `ALREADY_SENT`.
   */
  key: string;
};

/**
 * Texts a family about their booking at a venue, such as a receipt or a reminder of what is due
 * (decision 721). No buyer pays for these: they are on the venue's plan. So a new one takes one of
 * the organisation's texts for the day in the transaction that writes its row, in one statement
 * that can't pass the limit however many are sent at once, and is refused with `LIMIT_REACHED`,
 * row and all, once they are used up: that is Mela's guard on what it spends (decision 497). A key
 * already sent takes nothing, so a reminder job may scan what is due as often as it likes. A text
 * the gateway refuses keeps the one it took: rare, and cheaper than a second trip to give it back.
 * A new text also takes one of the number's own texts from this venue today (decision 738).
 */
@Injectable()
export class BookingMessages {
  constructor(
    private readonly recorded: RecordedSms,
    private readonly messages: MessagesRepository,
    private readonly limits: OrganizationLimits,
    private readonly recipients: RecipientAllowance,
  ) {}

  /** Throws `LIMIT_REACHED`, having sent and kept nothing, once today's texts are used up. */
  async send({
    organizationId,
    bookingId,
    purpose,
    key,
    ...text
  }: BookingMessage): Promise<MessageOutcome> {
    const max = await this.limits.limitFor(organizationId, 'smsPerDay');

    return this.recorded.send(
      { organizationId, channel: 'SMS', bookingId, purpose, sendKey: key },
      text,
      async (transaction) => {
        await this.recipients.take(organizationId, text.to);
        await this.limits.consumeDaily(transaction, organizationId, 'smsPerDay', 1, max);
      },
    );
  }

  /** The texts an organisation's bookings have used since then, which its plan counts. */
  sentSince(organizationId: string, since: Date): Promise<BookingTexts> {
    return this.messages.bookingTextsSince(organizationId, since);
  }
}
