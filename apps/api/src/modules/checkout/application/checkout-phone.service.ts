import {
  languageOf,
  type CheckoutView,
  type PhoneCodeRequest,
  type PhoneCodeVerify,
} from '@mela/contracts';
import { codeSms } from '@mela/emails';
import { Injectable, Logger } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { SmsSender } from '#core/sms/sms-sender.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { CodeAllowance, PaidMessages } from '../../messaging/index.js';
import {
  FeatureGate,
  LimitReachedError,
  OrganizationLimits,
} from '../../platform-settings/index.js';
import {
  contactOf,
  hashPhoneCode,
  newPhoneCode,
  PHONE_CODE_GAP_MS,
  PHONE_CODE_TTL_MS,
  PHONE_CODES_PER_CHECKOUT,
} from '../domain/checkout-contact.js';
import {
  CheckoutNotFoundError,
  PhoneCodeLimitError,
  PhoneCodeNotValidError,
  PhoneUnreachableError,
  SmsUnavailableError,
} from '../domain/checkout-errors.js';
import { repricedBy } from '../domain/checkout-price.js';
import { CheckoutPhoneRepository } from '../infrastructure/checkout-phone.repository.js';
import {
  CheckoutsRepository,
  type CheckoutRecord,
} from '../infrastructure/checkouts.repository.js';

import { CheckoutAccess } from './checkout-access.js';
import { CheckoutViews } from './checkout-views.js';
import { PaymentWithdrawal } from './payment-withdrawal.js';
import { smsOfferFor } from './sms-offer.js';

/**
 * Proving the number a buyer wants their tickets texted to (decision 448). A mistyped number
 * would send someone else's tickets, and the buyer's name, to a stranger, so the code comes first.
 * Each code is an SMS Mela pays for until the buyer pays the order's message fee (decision 453),
 * so every limit is checked before one is sent.
 */
@Injectable()
export class CheckoutPhone {
  private readonly logger = new Logger(CheckoutPhone.name);

  constructor(
    private readonly access: CheckoutAccess,
    private readonly views: CheckoutViews,
    private readonly checkouts: CheckoutsRepository,
    private readonly phones: CheckoutPhoneRepository,
    private readonly events: EventsService,
    private readonly allowance: CodeAllowance,
    private readonly messages: PaidMessages,
    private readonly sms: SmsSender,
    private readonly env: EnvService,
    private readonly clock: Clock,
    private readonly limits: OrganizationLimits,
    private readonly features: FeatureGate,
    private readonly withdrawal: PaymentWithdrawal,
  ) {}

  private get secret(): string {
    return this.env.get('TICKET_SIGNING_SECRET');
  }

  async requestCode(
    id: string,
    token: string | undefined,
    request: PhoneCodeRequest,
  ): Promise<CheckoutView> {
    return this.access.open(id, token, async (record) => {
      this.access.assertOpen(record);

      const { phone } = contactOf(
        { phone: request.phone, phoneCountry: request.country, phoneChannel: request.channel },
        smsOfferFor(record, this.sms),
      );
      const now = this.clock.now();

      this.assertMayAsk(record, now);
      await this.assertOrganizationMayText(record.organizationId);
      await this.assertAllowed(phone);

      const reprices = repricedBy(record, {
        phone,
        phoneChannel: request.channel,
        phoneVerifiedAt: phone === record.phone ? record.phoneVerifiedAt : null,
      });

      if (reprices) {
        await this.withdrawal.withdraw(record);
      }

      const code = newPhoneCode();
      const saved = await this.phones.saveCode({
        organizationId: record.organizationId,
        id,
        phone,
        channel: request.channel,
        codeHash: hashPhoneCode(this.secret, { checkoutId: id, phone, code }),
        now,
        expiresAt: new Date(now.getTime() + PHONE_CODE_TTL_MS),
        lastSentBefore: new Date(now.getTime() - PHONE_CODE_GAP_MS),
        reprices,
      });

      if (!saved) {
        throw new PhoneCodeLimitError();
      }

      if ((await this.text(record, phone, code)) === 'REFUSED') {
        throw new PhoneUnreachableError();
      }

      return this.viewOf(id);
    });
  }

  async verifyCode(
    id: string,
    token: string | undefined,
    { code }: PhoneCodeVerify,
  ): Promise<CheckoutView> {
    return this.access.open(id, token, async (record) => {
      this.access.assertOpen(record);

      const now = this.clock.now();
      const ref = { organizationId: record.organizationId, id, now };
      // Proving the number is what makes the message fee due.
      const reprices = repricedBy(record, { ...record, phoneVerifiedAt: now });

      if (reprices) {
        await this.withdrawal.withdraw(record);
      }

      const spent = await this.phones.spendAttempt(ref);
      const given =
        spent && hashPhoneCode(this.secret, { checkoutId: id, phone: spent.phone, code });

      if (
        !spent ||
        given !== spent.codeHash ||
        !(await this.phones.markVerified(ref, given, reprices))
      ) {
        throw new PhoneCodeNotValidError();
      }

      return this.viewOf(id);
    });
  }

  /** Read from the row as it stands, so a refusal costs no SMS and no allowance. */
  private assertMayAsk({ phoneCodesSent, phoneCodeSentAt }: CheckoutRecord, now: Date): void {
    const isTooSoon =
      phoneCodeSentAt !== null && now.getTime() - phoneCodeSentAt.getTime() < PHONE_CODE_GAP_MS;

    if (phoneCodesSent >= PHONE_CODES_PER_CHECKOUT || isTooSoon) {
      throw new PhoneCodeLimitError();
    }
  }

  /** Decision 497: past the organisation's texts for today, SMS isn't on offer until tomorrow. */
  private async assertOrganizationMayText(organizationId: string): Promise<void> {
    // Decision 498: with SMS switched off for the organisation, no code goes either.
    if (!(await this.features.isOn(organizationId, 'sms'))) {
      throw new SmsUnavailableError();
    }

    try {
      await this.limits.assertDailyRoom(organizationId, 'smsPerDay');
    } catch (error) {
      throw error instanceof LimitReachedError ? new SmsUnavailableError() : error;
    }
  }

  private async assertAllowed(phone: string): Promise<void> {
    const answer = await this.allowance.take(phone);

    if (answer === 'DAILY_LIMIT') {
      throw new SmsUnavailableError();
    }

    if (answer === 'NUMBER_LIMIT') {
      throw new PhoneCodeLimitError();
    }
  }

  /** A gateway that fails is the buyer's cue to try again in a minute, or to use email. */
  private async text(record: CheckoutRecord, phone: string, code: string) {
    const { organizationId, eventId, language } = record;
    const { name } = await this.events.find(eventId);

    try {
      return await this.messages.send({
        organizationId,
        eventId,
        channel: 'SMS',
        purpose: 'CODE',
        checkoutId: record.id,
        to: phone,
        text: codeSms({ language: languageOf(language), eventName: name, code }),
        tag: 'checkout-code',
      });
    } catch (error) {
      this.logger.error(error);

      throw new SmsUnavailableError();
    }
  }

  private async viewOf(id: string): Promise<CheckoutView> {
    const fresh = await this.checkouts.find(id);

    if (!fresh) {
      throw new CheckoutNotFoundError();
    }

    return this.views.of(fresh);
  }
}
