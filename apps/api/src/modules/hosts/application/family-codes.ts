import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  type FamilyCodeRequest,
  type FamilySession,
  type FamilySessionRequest,
} from '@mela/contracts';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { signFamilySession } from '#core/family-proof/family-session.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { PhoneNotTextableError } from '#core/sms/sms-errors.js';
import { Clock } from '#core/time/clock.js';

import { LookupCodeIssuer, LookupCodeVerifier, LookupContacts } from '../../ticketing/index.js';

import { FamilyReach } from './family-reach.js';

export const FAMILY_CODE_REQUESTED_TOPIC = 'family_code.requested';

const payloadSchema = z.object({
  phone: z.string().startsWith('+'),
  language: z.enum(LANGUAGES).default(DEFAULT_LANGUAGE),
});

/**
 * Proving a family's number (decision 922), the way Find my tickets proves a buyer's (455): the
 * request queues the code, so the answer takes as long whether or not the number is known, and
 * typing it back spends it once, with five tries, under a purpose of its own. What comes back is
 * the browser's signed proof of the number (923).
 */
@Injectable()
export class FamilyCodes {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contacts: LookupContacts,
    private readonly codes: LookupCodeVerifier,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /** Answers the same for every number Mela can text: nobody learns who is on a booking. */
  async request({ phone, country, language }: FamilyCodeRequest): Promise<void> {
    const reachable = phoneOf(this.contacts.readReachable({ phone, country }));

    await this.prisma.$transaction((transaction) =>
      writeOutboxEvent(transaction, FAMILY_CODE_REQUESTED_TOPIC, {
        phone: reachable,
        language: language ?? DEFAULT_LANGUAGE,
      }),
    );
  }

  async verify({ phone, country, code }: FamilySessionRequest): Promise<FamilySession> {
    const proved = phoneOf(this.contacts.read({ phone, country }));

    await this.codes.spend({ phone: proved }, code, 'family');

    const { token, expiresAt } = signFamilySession(
      proved,
      this.clock.now(),
      this.env.get('TICKET_SIGNING_SECRET'),
    );

    return { token, expiresAt: expiresAt.toISOString() };
  }
}

/**
 * Texts the code, in the worker, only to a number that reaches a booking at a venue approved to
 * text, within every limit a buyer's number has (decisions 803, 814): one live code a number, a
 * minute between codes, the number's hourly and daily caps and Mela's daily ceiling.
 */
@Injectable()
export class FamilyCodeHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly issuer: LookupCodeIssuer,
    private readonly reach: FamilyReach,
  ) {}

  onModuleInit(): void {
    this.registry.on(FAMILY_CODE_REQUESTED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { phone, language } = payloadSchema.parse(payload);

    await this.issuer.text({
      phone,
      purpose: 'family',
      language,
      isKnown: () => this.reach.mayBeTexted(phone),
      tag: 'family-code',
    });
  }
}

/** A family proves a mobile, never an address: the request's shape already says so. */
function phoneOf(contact: { email: string } | { phone: string }): string {
  if (!('phone' in contact)) {
    throw new PhoneNotTextableError();
  }

  return contact.phone;
}
