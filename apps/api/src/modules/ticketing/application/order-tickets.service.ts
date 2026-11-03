import { Injectable } from '@nestjs/common';
import {
  describeRefundPolicy,
  SUPPORTED_CURRENCIES,
  type OrderTickets,
  type TicketAttendee,
} from '@ticketpulse/contracts';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { EnvService } from '../../../core/config/env.service.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { LivePublisher } from '../../../core/live/live.publisher.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { EventsService } from '../../events/index.js';
import {
  ATTENDEE_EMAIL_REQUESTED_TOPIC,
  OrdersRepository,
  OrderVersionConflictError,
  verifyOrder,
} from '../../orders/index.js';
import { OrderNotFoundError, TicketNotSendableError } from '../domain/ticket-errors.js';
import { signTicket } from '../domain/ticket-credential.js';
import { ticketCount, TicketsRepository } from '../infrastructure/tickets.repository.js';
import { TicketPdfService } from './ticket-pdf.service.js';

@Injectable()
export class OrderTicketsService {
  constructor(
    private readonly orders: OrdersRepository,
    private readonly tickets: TicketsRepository,
    private readonly events: EventsService,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
    private readonly pdfs: TicketPdfService,
    private readonly audit: AuditLog,
    private readonly prisma: PrismaService,
    private readonly live: LivePublisher,
  ) {}

  /** Nothing is read until the token matches, so a guessed code reaches nothing. */
  private async proven(code: string, token: string | undefined) {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const order = await this.orders.findByCode(code);

    if (!order || !token || !verifyOrder(order.id, token, secret)) {
      throw new OrderNotFoundError();
    }

    return order;
  }

  async pdf(code: string, token: string | undefined): Promise<Buffer> {
    const pdf = await this.pdfs.forOrder(await this.proven(code, token));

    if (!pdf) {
      throw new OrderNotFoundError();
    }

    return pdf;
  }

  /** For an organiser helping a buyer. It holds working QR codes, so it goes in the audit log. */
  async pdfForOrganizer(orderId: string): Promise<Buffer> {
    const order = z.uuid().safeParse(orderId).success ? await this.orders.find(orderId) : null;

    if (order?.organizationId !== this.tenant.organizationId) {
      throw new OrderNotFoundError();
    }

    const pdf = await this.pdfs.forOrder(order);

    if (!pdf) {
      throw new OrderNotFoundError('This order has no valid tickets.');
    }

    await this.prisma.$transaction(async (transaction) => {
      await this.audit.record(transaction, {
        organizationId: order.organizationId,
        action: 'ORDER_TICKETS_DOWNLOADED',
        targetId: order.id,
        targetLabel: order.code,
      });
      await this.orders.recordEvent(transaction, { order, type: 'TICKETS_DOWNLOADED' });
    });

    this.live.publish(order.organizationId, { topic: 'orders', eventId: order.eventId });

    return pdf;
  }

  private async organizerTicket(orderId: string, ticketId: string) {
    const ids = z.uuid();
    const ticket =
      ids.safeParse(orderId).success && ids.safeParse(ticketId).success
        ? await this.prisma.issuedTicket.findFirst({
            where: { id: ticketId, orderId, organizationId: this.tenant.organizationId },
            include: { order: { select: { code: true } } },
          })
        : null;

    if (!ticket) {
      throw new OrderNotFoundError();
    }

    return ticket;
  }

  /** Records which fields changed and never their values, which are on the ticket. */
  async updateAttendee(
    orderId: string,
    ticketId: string,
    version: number,
    { name, email }: TicketAttendee,
  ): Promise<void> {
    const ticket = await this.organizerTicket(orderId, ticketId);
    const { organizationId } = ticket;
    const fields = [
      ...(ticket.attendeeName === name ? [] : ['name']),
      ...(ticket.attendeeEmail === email ? [] : ['email']),
    ].join(', ');

    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.order.updateMany({
        where: { id: orderId, organizationId, version },
        data: { version: { increment: 1 } },
      });

      if (count === 0) {
        throw new OrderVersionConflictError();
      }

      await transaction.issuedTicket.update({
        where: { id: ticketId },
        data: {
          attendeeName: name,
          attendeeEmail: email,
          ...(email === '' && { attendeeEmailRequested: false }),
        },
      });

      if (fields !== '') {
        await this.audit.record(transaction, {
          organizationId,
          action: 'ORDER_ATTENDEE_CHANGED',
          targetId: orderId,
          targetLabel: ticket.order.code,
          after: { ticket: ticket.manualCode, fields },
        });
        await this.orders.recordEvent(transaction, {
          order: { id: orderId, organizationId },
          type: 'ATTENDEE_CHANGED',
          data: { ticket: ticket.manualCode, fields },
        });
      }
    });

    this.live.publish(organizationId, { topic: 'orders', eventId: ticket.eventId });
  }

  /** Goes to the address on the ticket. A repeat clears the last send, so it goes again. */
  async sendToAttendee(orderId: string, ticketId: string): Promise<void> {
    const ticket = await this.organizerTicket(orderId, ticketId);
    const { organizationId, attendeeEmail, status } = ticket;

    if (status !== 'VALID' || attendeeEmail === '') {
      throw new TicketNotSendableError(
        status === 'VALID' ? 'Add their email first.' : 'This ticket no longer works.',
      );
    }

    await this.prisma.$transaction(async (transaction) => {
      await transaction.issuedTicket.update({
        where: { id: ticketId },
        data: { attendeeEmailRequested: true, attendeeEmailSentAt: null },
      });
      await writeOutboxEvent(transaction, ATTENDEE_EMAIL_REQUESTED_TOPIC, { orderId });
      await this.audit.record(transaction, {
        organizationId,
        action: 'ORDER_ATTENDEE_EMAIL_SENT',
        targetId: orderId,
        targetLabel: ticket.order.code,
        after: { ticket: ticket.manualCode },
      });
      await this.orders.recordEvent(transaction, {
        order: { id: orderId, organizationId },
        type: 'ATTENDEE_EMAIL_REQUESTED',
        data: { ticket: ticket.manualCode },
      });
    });

    this.live.publish(organizationId, { topic: 'orders', eventId: ticket.eventId });
  }

  async find(code: string, token: string | undefined): Promise<OrderTickets> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const order = await this.proven(code, token);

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
        tickets: tickets.map(({ id, name, manualCode, keyId, status, eventId, attendeeName }) => ({
          id,
          name,
          manualCode,
          status,
          holderName: attendeeName || `${order.firstName} ${order.lastName}`,
          credential:
            status === 'VALID' ? signTicket(secret, { eventId, ticketId: id, keyId }) : null,
        })),
      };
    });
  }
}
