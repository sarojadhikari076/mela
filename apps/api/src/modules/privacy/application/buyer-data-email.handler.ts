import { Injectable, type OnModuleInit } from '@nestjs/common';
import { renderBuyerDataEmail } from '@ticketpulse/emails';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { Clock } from '#core/time/clock.js';

import {
  hashLookupCode,
  hashLookupEmail,
  newLookupCode,
  TicketLookupsRepository,
} from '../../ticketing/index.js';
import { BUYER_DATA_REQUESTED_TOPIC } from '../domain/privacy-topics.js';
import { BuyerDataRepository } from '../infrastructure/buyer-data.repository.js';

export const BUYER_DATA_CODE_MINUTES = 15;

const MINUTE_MS = 60_000;

const payloadSchema = z.object({ email: z.email() });

/**
 * Here and not in the request, so the answer takes as long whether or not the address is known.
 * The code is made here too, so it is never in the outbox. An unknown address gets nothing, and
 * asking again within a minute sends nothing, so this cannot be used to fill a stranger's inbox.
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
    const { email } = payloadSchema.parse(payload);
    const now = this.clock.now();
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const emailHash = hashLookupEmail(email, secret, 'privacy');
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
      codeHash: hashLookupCode(email, code, secret, 'privacy'),
      expiresAt: new Date(now.getTime() + BUYER_DATA_CODE_MINUTES * MINUTE_MS),
      createdAt: now,
    });

    try {
      await this.email.send({
        to: email,
        tag: 'my-data-code',
        ...(await renderBuyerDataEmail({
          site: this.email.site,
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
