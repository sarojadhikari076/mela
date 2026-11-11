import { BUYER_DATA_PURPOSES, LANGUAGES, type BuyerDataPurpose } from '@mela/contracts';
import { renderBuyerDataEmail, renderErasureCodeEmail } from '@mela/emails';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { Clock } from '#core/time/clock.js';

import {
  hashLookupCode,
  hashLookupEmail,
  type LookupPurpose,
  newLookupCode,
  TicketLookupsRepository,
} from '../../ticketing/index.js';
import { BUYER_DATA_REQUESTED_TOPIC } from '../domain/privacy-topics.js';
import { BuyerDataRepository } from '../infrastructure/buyer-data.repository.js';

const BUYER_DATA_CODE_MINUTES = 15;

const MINUTE_MS = 60_000;

/** Defaulted, so an event queued before erasure existed still asks for the code it meant. */
const payloadSchema = z.object({
  email: z.email(),
  purpose: z.enum(BUYER_DATA_PURPOSES).default('access'),
  /** Defaulted too, for a request queued before the storefront spoke Nepali. */
  language: z.enum(LANGUAGES).default('en'),
});

/**
 * What each purpose needs: the row the code lives in, the email that carries it, and the tag the
 * delivery is logged under. `access` keeps the `privacy` lookup purpose it was built with.
 */
const CODES: Record<
  BuyerDataPurpose,
  { lookup: LookupPurpose; tag: string; render: typeof renderBuyerDataEmail }
> = {
  access: { lookup: 'privacy', tag: 'my-data-code', render: renderBuyerDataEmail },
  erasure: { lookup: 'erasure', tag: 'erasure-code', render: renderErasureCodeEmail },
};

/**
 * Here and not in the request, so the answer takes as long whether or not the address is known.
 * The code is made here too, so it is never in the outbox. An unknown address gets nothing, and
 * asking again within a minute sends nothing, so this cannot be used to fill a stranger's inbox.
 *
 * One handler for both halves of doc 09, because the rate limit and the "we tell you nothing
 * either way" answer have to be the same whether someone wants a copy or wants to be forgotten.
 */
@Injectable()
export class BuyerDataEmailHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly lookups: TicketLookupsRepository,
    private readonly buyer: BuyerDataRepository,
    private readonly email: EmailSender,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.registry.on(BUYER_DATA_REQUESTED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { email, purpose, language } = payloadSchema.parse(payload);
    const { lookup, tag, render } = CODES[purpose];
    const now = this.clock.now();
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const emailHash = hashLookupEmail(email, secret, lookup);
    const existing = await this.lookups.find(emailHash);

    await this.lookups.deleteExpired(now);

    if (
      (existing && now.getTime() - existing.createdAt.getTime() < MINUTE_MS) ||
      !(await this.buyer.isKnown(email))
    ) {
      return;
    }

    const code = newLookupCode();

    await this.lookups.replace({
      emailHash,
      codeHash: hashLookupCode(email, code, secret, lookup),
      expiresAt: new Date(now.getTime() + BUYER_DATA_CODE_MINUTES * MINUTE_MS),
      createdAt: now,
    });

    try {
      await this.email.send({
        to: email,
        tag,
        ...(await render({
          site: this.email.site,
          language,
          code,
          minutes: BUYER_DATA_CODE_MINUTES,
        })),
      });
    } catch (error) {
      // Or the job's retry would count as asking again within the minute.
      await this.lookups.remove(emailHash);
      throw error;
    }
  }
}
