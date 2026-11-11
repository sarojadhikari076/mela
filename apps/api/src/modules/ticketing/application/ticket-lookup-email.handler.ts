import { DEFAULT_LANGUAGE, LANGUAGES } from '@mela/contracts';
import { renderTicketLookupEmail } from '@mela/emails';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { Clock } from '#core/time/clock.js';

import { OrdersRepository } from '../../orders/index.js';
import { hashLookupCode, hashLookupEmail, newLookupCode } from '../domain/lookup-code.js';
import { TicketLookupsRepository } from '../infrastructure/ticket-lookups.repository.js';

import { TICKET_LOOKUP_REQUESTED_TOPIC } from './ticket-lookup.service.js';

const LOOKUP_CODE_MINUTES = 15;

const MINUTE_MS = 60_000;

// A request queued before decision 440 has no language, and is English.
const payloadSchema = z.object({
  email: z.email(),
  language: z.enum(LANGUAGES).default(DEFAULT_LANGUAGE),
});

/**
 * Here and not in the request, so the answer takes as long whether or not the address has orders.
 * The code is made here too, so it's never in the outbox. An address with no orders gets nothing,
 * and asking again within a minute sends nothing, so this can't be used to fill a stranger's inbox.
 */
@Injectable()
export class TicketLookupEmailHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly lookups: TicketLookupsRepository,
    private readonly orders: OrdersRepository,
    private readonly email: EmailSender,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.registry.on(TICKET_LOOKUP_REQUESTED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { email, language } = payloadSchema.parse(payload);
    const now = this.clock.now();
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const emailHash = hashLookupEmail(email, secret, 'tickets');
    const existing = await this.lookups.find(emailHash);

    await this.lookups.deleteExpired(now);

    if (
      (existing && now.getTime() - existing.createdAt.getTime() < MINUTE_MS) ||
      !(await this.orders.hasBuyer(email))
    ) {
      return;
    }

    const code = newLookupCode();

    await this.lookups.replace({
      emailHash,
      codeHash: hashLookupCode(email, code, secret, 'tickets'),
      expiresAt: new Date(now.getTime() + LOOKUP_CODE_MINUTES * MINUTE_MS),
      createdAt: now,
    });

    try {
      await this.email.send({
        to: email,
        tag: 'find-my-tickets-code',
        ...(await renderTicketLookupEmail({
          site: this.email.site,
          language,
          code,
          minutes: LOOKUP_CODE_MINUTES,
        })),
      });
    } catch (error) {
      // Or the job's retry would count as asking again within the minute.
      await this.lookups.remove(emailHash);
      throw error;
    }
  }
}
