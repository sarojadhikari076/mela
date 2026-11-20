import { Injectable } from '@nestjs/common';

import { SmsUnavailableError } from '#core/sms/sms-errors.js';
import { SmsNotSentError, SmsSender } from '#core/sms/sms-sender.js';

import { BookingMessages } from '../../messaging/index.js';
import { FeatureGate, LimitReachedError } from '../../platform-settings/index.js';
import { InviteNotTextedError } from '../domain/guest-errors.js';
import { inviteSms } from '../domain/headcount.js';

const SECURE_SCHEME = 'https://';

export type InviteText = {
  organizationId: string;
  bookingId: string;
  householdId: string;
  phone: string;
  family: string;
  link: string;
};

/**
 * A household's invitation by SMS (P2b, decision 928): the venue's text, through
 * `BookingMessages`, so it is on the venue's plan, behind its SMS switch, its staff's approval and
 * its daily limit, and the number's own cap (decisions 721 and 738). Named by the household and
 * the number, so a second press sends nothing and a corrected number can be texted once more.
 */
@Injectable()
export class GuestTexts {
  constructor(
    private readonly sms: SmsSender,
    private readonly features: FeatureGate,
    private readonly messages: BookingMessages,
  ) {}

  async invite({ organizationId, bookingId, householdId, phone, family, link }: InviteText) {
    if (!this.sms.canText(phone) || !(await this.features.isOn(organizationId, 'sms'))) {
      throw new SmsUnavailableError();
    }

    const bare = link.startsWith(SECURE_SCHEME) ? link.slice(SECURE_SCHEME.length) : link;
    let outcome: 'SENT' | 'REFUSED' | 'ALREADY_SENT';

    try {
      outcome = await this.messages.send({
        organizationId,
        bookingId,
        purpose: 'INVITE',
        key: `invite:${householdId}:${phone}`,
        to: phone,
        text: inviteSms({ family, link: bare }),
        tag: 'household-invite',
      });
    } catch (error) {
      if (error instanceof LimitReachedError) {
        throw new SmsUnavailableError();
      }

      throw error instanceof SmsNotSentError ? new InviteNotTextedError() : error;
    }

    if (outcome === 'REFUSED') {
      throw new InviteNotTextedError();
    }
  }
}
