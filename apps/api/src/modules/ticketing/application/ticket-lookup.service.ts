import { Injectable } from '@nestjs/common';
import type {
  RequestTicketLookup,
  TicketLookupResult,
  VerifyTicketLookup,
} from '@ticketpulse/contracts';

import { EnvService } from '../../../core/config/env.service.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';
import { Clock } from '../../../core/time/clock.js';
import { OrdersRepository, signOrder } from '../../orders/index.js';
import { hashLookupCode, hashLookupEmail } from '../domain/lookup-code.js';
import { LookupCodeNotValidError } from '../domain/ticket-errors.js';
import { TicketLookupsRepository } from '../infrastructure/ticket-lookups.repository.js';

export const TICKET_LOOKUP_REQUESTED_TOPIC = 'ticket_lookup.requested';

/** Lets a buyer with no account back to their orders, by proving the address they bought with. */
@Injectable()
export class TicketLookupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lookups: TicketLookupsRepository,
    private readonly orders: OrdersRepository,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /** Answers the same for every address, so nobody can test who has bought what. */
  async request({ email }: RequestTicketLookup): Promise<void> {
    await this.prisma.$transaction((transaction) =>
      writeOutboxEvent(transaction, TICKET_LOOKUP_REQUESTED_TOPIC, { email }),
    );
  }

  /** Every failure is the same error, so a guess learns nothing about the address or the code. */
  async verify({ email, code }: VerifyTicketLookup): Promise<TicketLookupResult> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const emailHash = hashLookupEmail(email, secret);

    if (!(await this.lookups.spendAttempt(emailHash, this.clock.now()))) {
      throw new LookupCodeNotValidError();
    }

    const lookup = await this.lookups.find(emailHash);

    if (
      lookup?.codeHash !== hashLookupCode(email, code, secret) ||
      !(await this.lookups.consume(lookup.id))
    ) {
      throw new LookupCodeNotValidError();
    }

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
