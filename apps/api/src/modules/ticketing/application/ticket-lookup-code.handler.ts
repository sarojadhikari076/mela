import { DEFAULT_LANGUAGE, LANGUAGES } from '@mela/contracts';
import { renderTicketLookupEmail } from '@mela/emails';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { OrdersRepository } from '../../orders/index.js';

import { LookupCodeIssuer } from './lookup-code-issuer.service.js';
import { TICKET_LOOKUP_REQUESTED_TOPIC } from './ticket-lookup.service.js';

/** A request queued before decision 440 has no language, and is English. */
const language = z.enum(LANGUAGES).default(DEFAULT_LANGUAGE);

/** An address, or a number as E.164 since decision 455. */
const lookupPayloadSchema = z.union([
  z.object({ email: z.email(), language }),
  z.object({ phone: z.string().startsWith('+'), language }),
]);

/** Sends the code that opens a buyer's orders, to whichever contact they asked with. */
@Injectable()
export class TicketLookupCodeHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly issuer: LookupCodeIssuer,
    private readonly orders: OrdersRepository,
  ) {}

  onModuleInit(): void {
    this.registry.on(TICKET_LOOKUP_REQUESTED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { language: chosen, ...contact } = lookupPayloadSchema.parse(payload);

    await this.issuer.issue({
      contact,
      purpose: 'tickets',
      language: chosen,
      isKnown: () => this.orders.hasBuyer(contact),
      email: { tag: 'find-my-tickets-code', render: renderTicketLookupEmail },
    });
  }
}
