import { DEFAULT_LANGUAGE, LANGUAGES, type OccasionCodeRequest } from '@mela/contracts';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { BotCheckService } from '#core/bot-check/bot-check.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { PhoneNotTextableError } from '#core/sms/sms-errors.js';

import { LookupCodeIssuer, LookupContacts } from '../../ticketing/index.js';

import { OccasionReach } from './occasion-reach.js';

export const OCCASION_CODE_REQUESTED_TOPIC = 'occasion_code.requested';

/** The country a function is planned in, whose mobiles may ask for a code to start one. */
const NEPAL_PREFIX = '+977';

const payloadSchema = z.object({
  phone: z.string().startsWith('+'),
  language: z.enum(LANGUAGES).default(DEFAULT_LANGUAGE),
});

/**
 * The code a family with no booking anywhere proves its number with, to start its first function
 * (decision 1107). It is the family's own code, typed back at `/v1/family/sessions` like any
 * other, so the proof it makes is the one every family route already reads. Queued, so the answer
 * takes as long for every number.
 */
@Injectable()
export class OccasionCodes {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contacts: LookupContacts,
    private readonly botCheck: BotCheckService,
  ) {}

  async request(input: OccasionCodeRequest, clientAddress: string): Promise<void> {
    await this.botCheck.assertHuman(input.botCheckToken, clientAddress);

    const contact = this.contacts.readReachable({ phone: input.phone, country: input.country });

    if (!('phone' in contact)) {
      throw new PhoneNotTextableError();
    }

    await this.prisma.$transaction((transaction) =>
      writeOutboxEvent(transaction, OCCASION_CODE_REQUESTED_TOPIC, {
        phone: contact.phone,
        language: input.language ?? DEFAULT_LANGUAGE,
      }),
    );
  }
}

/**
 * Texts it, in the worker, to a Nepali mobile, or to a number abroad that a proved host added to
 * their function (K1.2, decision 1109), within every limit a buyer's number has: one live code a
 * number, a minute between codes, the number's hourly and daily caps and Mela's daily ceiling
 * (decisions 803 and 814). The person typing the number is the one who will hold it, as at any
 * sign-up, so no venue's approval is asked, as decision 738 asks of a number a venue wrote.
 */
@Injectable()
export class OccasionCodeHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly issuer: LookupCodeIssuer,
    private readonly reach: OccasionReach,
  ) {}

  onModuleInit(): void {
    this.registry.on(OCCASION_CODE_REQUESTED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { phone, language } = payloadSchema.parse(payload);

    await this.issuer.text({
      phone,
      purpose: 'family',
      language,
      isKnown: async () => phone.startsWith(NEPAL_PREFIX) || (await this.reach.reaches(phone)),
      tag: 'occasion-code',
    });
  }
}
