import { Injectable } from '@nestjs/common';
import {
  describeRefundPolicy,
  SUPPORTED_CURRENCIES,
  type OrderTickets,
} from '@ticketpulse/contracts';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { EnvService } from '../../../core/config/env.service.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { EventsService } from '../../events/index.js';
import { OrdersRepository, verifyOrder } from '../../orders/index.js';
import { OrderNotFoundError } from '../domain/ticket-errors.js';
import { signTicket } from '../domain/ticket-credential.js';
import { ticketCount, TicketsRepository } from '../infrastructure/tickets.repository.js';

@Injectable()
export class OrderTicketsService {
  constructor(
    private readonly orders: OrdersRepository,
    private readonly tickets: TicketsRepository,
    private readonly events: EventsService,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
  ) {}

  /** Nothing is read until the token matches, so a guessed code reaches nothing. */
  async find(code: string, token: string | undefined): Promise<OrderTickets> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const order = await this.orders.findByCode(code);

    if (!order || !token || !verifyOrder(order.id, token, secret)) {
      throw new OrderNotFoundError();
    }

    return this.cls.run(async () => {
      this.tenant.enter(order.organizationId);

      const event = await this.events.find(order.eventId);
      const tickets = await this.tickets.listForOrder(order.id);
      const currency = z.enum(SUPPORTED_CURRENCIES).parse(order.currency);

      return {
        code: order.code,
        status: order.status,
        firstName: order.firstName,
        email: order.email,
        eventName: event.name,
        eventSlug: event.slug,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        timezone: event.timezone,
        venueName: event.venueName,
        venueAddress: event.venueAddress,
        city: event.city,
        coverImageUrl: event.coverImageUrl,
        refundPolicy: describeRefundPolicy(event),
        minimumAge: event.minimumAge,
        total: { amountMinor: order.totalMinor, currency },
        items: order.items.map(({ id, nameSnapshot, choiceNames, quantity }) => ({
          id,
          name: nameSnapshot,
          choices: choiceNames,
          quantity,
        })),
        isReady: tickets.length === ticketCount(order),
        tickets: tickets.map(({ id, name, manualCode, keyId, status, eventId }) => ({
          id,
          name,
          manualCode,
          status,
          credential:
            status === 'VALID' ? signTicket(secret, { eventId, ticketId: id, keyId }) : null,
        })),
      };
    });
  }
}
