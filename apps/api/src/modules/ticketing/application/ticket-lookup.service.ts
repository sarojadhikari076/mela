import {
  DEFAULT_LANGUAGE,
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

export const TICKET_LOOKUP_REQUESTED_TOPIC = 'ticket_lookup.requested';

/** Lets a buyer with no account back to their orders, by proving the address they bought with. */
@Injectable()
export class TicketLookupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: LookupCodeVerifier,
    private readonly orders: OrdersRepository,
    private readonly env: EnvService,
  ) {}

  /** Answers the same for every address, so nobody can test who has bought what. */
  async request({ email, language = DEFAULT_LANGUAGE }: RequestTicketLookup): Promise<void> {
    await this.prisma.$transaction((transaction) =>
      writeOutboxEvent(transaction, TICKET_LOOKUP_REQUESTED_TOPIC, { email, language }),
    );
  }

  async verify({ email, code }: VerifyTicketLookup): Promise<TicketLookupResult> {
    await this.codes.spend(email, code, 'tickets');

    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const orders = await this.orders.listForBuyer(email);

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
