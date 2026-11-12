import {
  DEFAULT_LANGUAGE,
  lookupContactOf,
  type RequestTicketLookup,
  type TicketLookupResult,
  type VerifyTicketLookup,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';

import { OrdersRepository, signOrder } from '../../orders/index.js';

import { LookupCodeVerifier } from './lookup-code-verifier.service.js';
import { LookupContacts } from './lookup-contacts.js';

export const TICKET_LOOKUP_REQUESTED_TOPIC = 'ticket_lookup.requested';

/**
 * Lets a buyer with no account back to their orders, by proving the address or the mobile they
 * bought with (decision 455). A number opens only the orders it was proved on at checkout.
 */
@Injectable()
export class TicketLookupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: LookupCodeVerifier,
    private readonly contacts: LookupContacts,
    private readonly orders: OrdersRepository,
    private readonly env: EnvService,
  ) {}

  /** Answers the same for every contact, so nobody can test who has bought what. */
  async request(body: RequestTicketLookup): Promise<void> {
    const contact = this.contacts.readReachable(lookupContactOf(body));
    const language = body.language ?? DEFAULT_LANGUAGE;

    await this.prisma.$transaction((transaction) =>
      writeOutboxEvent(transaction, TICKET_LOOKUP_REQUESTED_TOPIC, { ...contact, language }),
    );
  }

  async verify(body: VerifyTicketLookup): Promise<TicketLookupResult> {
    const contact = this.contacts.read(lookupContactOf(body));

    await this.codes.spend(contact, body.code, 'tickets');

    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const orders = await this.orders.listForBuyer(contact);

    return {
      orders: orders.map(({ id, code: orderCode, status, event }) => ({
        code: orderCode,
        status,
        eventName: event.name,
        startsAt: event.occurrences[0]?.startsAt.toISOString() ?? null,
        timezone: event.timezone,
        venueName: event.venueName,
        city: event.city,
        token: signOrder(id, secret),
      })),
    };
  }
}
