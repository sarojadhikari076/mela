import { Injectable } from '@nestjs/common';

import { SmsUnavailableError } from '#core/sms/sms-errors.js';
import { SmsNotSentError, SmsSender } from '#core/sms/sms-sender.js';

import {
  FeatureGate,
  LimitReachedError,
  OrganizationLimits,
} from '../../platform-settings/index.js';
import { QuoteNotTextedError } from '../domain/booking-errors.js';

/**
 * The texts a venue sends a family (doc 22, P1e): a quote's link and the code that accepts it.
 * Each follows the organisation's SMS switch and daily limit (decisions 497 and 498), counts
 * against that limit once sent, and a text the gateway refuses is said, not swallowed. They go
 * straight through `SmsSender` until a message can belong to a booking (721), which records them.
 */
@Injectable()
export class VenueTexts {
  constructor(
    private readonly sms: SmsSender,
    private readonly features: FeatureGate,
    private readonly limits: OrganizationLimits,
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

  async send(organizationId: string, to: string, text: string, tag: string): Promise<void> {
    let outcome: 'SENT' | 'REFUSED';

    try {
      ({ outcome } = await this.sms.send({ to, text, tag }));
    } catch (error) {
      throw error instanceof SmsNotSentError ? new QuoteNotTextedError() : error;
    }

    if (outcome === 'REFUSED') {
      throw new QuoteNotTextedError();
    }

    await this.limits.recordDaily(organizationId, 'smsPerDay', 1);
  }
}
