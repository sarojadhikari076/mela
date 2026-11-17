import { Injectable } from '@nestjs/common';

import { SmsUnavailableError } from '#core/sms/sms-errors.js';
import { SmsNotSentError, SmsSender } from '#core/sms/sms-sender.js';

import { BookingMessages, type BookingMessagePurpose } from '../../messaging/index.js';
import {
  FeatureGate,
  LimitReachedError,
  OrganizationLimits,
} from '../../platform-settings/index.js';
import { QuoteNotTextedError } from '../domain/booking-errors.js';

export type VenueText = {
  organizationId: string;
  bookingId: string;
  purpose: Extract<BookingMessagePurpose, 'QUOTE' | 'QUOTE_CODE'>;
  /** Names this one text; a second send with it sends nothing (decision 721). */
  key: string;
  to: string;
  text: string;
  tag: string;
};

/**
 * The texts a venue sends a family about a quote (doc 22, P1e): its link and the code that accepts
 * it. Each follows the organisation's SMS switch and daily limit (decisions 497 and 498), goes
 * through `BookingMessages`, so it is recorded against the booking and counted once (721, 727), and
 * a text the gateway refuses is said, not swallowed.
 */
@Injectable()
export class VenueTexts {
  constructor(
    private readonly sms: SmsSender,
    private readonly features: FeatureGate,
    private readonly limits: OrganizationLimits,
    private readonly messages: BookingMessages,
  ) {}

  /** Before anything is spent: the number can be texted, and the venue may text today. */
  async assertMayText(organizationId: string, phone: string): Promise<void> {
    if (!this.sms.canText(phone) || !(await this.features.isOn(organizationId, 'sms'))) {
      throw new SmsUnavailableError();
    }

    try {
      await this.limits.assertDailyRoom(organizationId, 'smsPerDay');
    } catch (error) {
      throw error instanceof LimitReachedError ? new SmsUnavailableError() : error;
    }
  }

  async send(text: VenueText): Promise<void> {
    let outcome: 'SENT' | 'REFUSED' | 'ALREADY_SENT';

    try {
      outcome = await this.messages.send(text);
    } catch (error) {
      if (error instanceof LimitReachedError) {
        throw new SmsUnavailableError();
      }

      throw error instanceof SmsNotSentError ? new QuoteNotTextedError() : error;
    }

    if (outcome === 'REFUSED') {
      throw new QuoteNotTextedError();
    }
  }
}
