import {
  isUuid,
  languageOf,
  type OrderTickets,
  paidWithOf,
  SUPPORTED_CURRENCIES,
  type TicketAttendee,
} from '@mela/contracts';
import { refundPolicyIn } from '@mela/emails';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { AuditLog } from '#core/audit/audit-log.js';
import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import { EventsService } from '../../events/index.js';
import {
  ATTENDEE_EMAIL_REQUESTED_TOPIC,
  OrdersRepository,
  OrderVersionConflictError,
  verifyOrder,
} from '../../orders/index.js';
import { ticketCount } from '../domain/order-tickets.js';
import { signTicket } from '../domain/ticket-credential.js';
import { OrderNotFoundError, TicketNotSendableError } from '../domain/ticket-errors.js';
import { TicketsRepository } from '../infrastructure/tickets.repository.js';

import { TicketPdfService, type TicketPdfFormat } from './ticket-pdf.service.js';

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
    private readonly tenantPrisma: TenantPrismaService,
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

  async pdf(
    code: string,
    token: string | undefined,
    format: TicketPdfFormat = 'a4',
  ): Promise<Buffer> {
    const pdf = await this.pdfs.forOrder(await this.proven(code, token), undefined, format);

    if (!pdf) {
      throw new OrderNotFoundError();
    }

    return pdf;
  }

  /**
   * For an organiser helping a buyer. It holds working QR codes, so it goes in the audit log.
   *
   * Read through the tenant client, not by comparing `organizationId` afterwards: that comparison
   * is the organisation half of the check and leaves out the event half. An event manager is
   * scoped to the events they are assigned (doc 03), and no route here carries an `:eventId` for
   * `PolicyGuard` to check, so the only thing standing between a manager and another event's
   * working tickets is this query. `Order` is in `EVENT_SCOPED_FIELDS`, so the client answers
   * nothing for an event they do not work, which reads as a missing order — as it should.
   */
  async pdfForOrganizer(orderId: string): Promise<Buffer> {
    const order = isUuid(orderId) ? await this.orders.findForOrganizer(orderId) : null;

    if (!order) {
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

  /** Through the tenant client, so an event manager reaches only their own events' tickets. */
  private async organizerTicket(orderId: string, ticketId: string) {
    const ids = z.uuid();
    const ticket =
      ids.safeParse(orderId).success && ids.safeParse(ticketId).success
        ? await this.tenantPrisma.client.issuedTicket.findFirst({
            where: { id: ticketId, orderId },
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
      if (!(await this.orders.bumpVersion(transaction, { id: orderId, organizationId, version }))) {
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

      // Side by side: a buyer at the gate on one bar of signal waits on the slowest, not the sum.
      const [event, tickets, seller] = await Promise.all([
        this.events.find(order.eventId),
        this.tickets.listForOrder(order.id),
        this.events.organiser(order.eventId),
      ]);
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
        organiserName: seller.name,
        paidWith: paidWithOf(order),
        // In the language the order was bought in, which is the page's for its buyer (440).
        refundPolicy: refundPolicyIn(languageOf(order.language), event),
        minimumAge: event.minimumAge,
        total: { amountMinor: order.totalMinor, currency },
        items: order.items.map(({ id, nameSnapshot, choiceNames, quantity }) => ({
          id,
          name: nameSnapshot,
          choices: choiceNames,
          quantity,
        })),
        invoice: order.invoice && {
          ...order.invoice,
          issuedAt: order.invoice.issuedAt.toISOString(),
        },
        isReady: tickets.length === ticketCount(order),
        tickets: tickets.map(
          ({ id, orderItemId, name, manualCode, keyId, status, eventId, attendeeName }) => ({
            id,
            orderItemId,
            name,
            manualCode,
            status,
            holderName: attendeeName || `${order.firstName} ${order.lastName}`,
            credential:
              status === 'VALID' ? signTicket(secret, { eventId, ticketId: id, keyId }) : null,
          }),
        ),
      };
    });
  }
}
