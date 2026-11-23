import {
  fullName,
  GUEST_CSV_COLUMNS,
  type GuestInput,
  type GuestList,
  type GuestUpdate,
  type GuestView,
  type ListGuestsQuery,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { toCsv } from '#core/http/csv.js';
import { parseVersion } from '#core/http/if-match.js';
import { toPage } from '#core/http/pagination.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { HoldsService } from '../../inventory/index.js';
import { GuestOrdersRepository, OrdersRepository } from '../../orders/index.js';
import { OrganizationLimits } from '../../platform-settings/index.js';
import { TicketsRepository } from '../../ticketing/index.js';
import {
  GuestAlreadyAdmittedError,
  GuestAlreadyListedError,
  GuestEditConflictError,
  GuestNotFoundError,
  GuestRevokedError,
} from '../domain/guest-errors.js';
import { guestKey } from '../domain/guest-rows.js';
import { toGuestView } from '../domain/guest-view.js';

import { GUEST_TRANSACTION_OPTIONS, GuestWriter } from './guest-writer.js';

/**
 * The guest list an organiser works with by hand: who is on it, adding one, changing one, taking
 * one off, and the download. Doc 07: a guest is an order nobody paid for, and `GuestWriter` holds
 * what that means, so this file and `GuestImportsService` write them the same way.
 */
@Injectable()
export class GuestsService {
  constructor(
    private readonly writer: GuestWriter,
    private readonly prisma: PrismaService,
    private readonly guestOrders: GuestOrdersRepository,
    private readonly orders: OrdersRepository,
    private readonly tickets: TicketsRepository,
    private readonly holds: HoldsService,
    private readonly events: EventsService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly limits: OrganizationLimits,
    private readonly live: LivePublisher,
    private readonly clock: Clock,
  ) {}

  async list(eventId: string, query: ListGuestsQuery): Promise<GuestList> {
    await this.events.find(eventId);

    const { rows, total, active } = await this.guestOrders.page(eventId, query);

    return { ...toPage(rows.map(toGuestView), total, query), activeTickets: active };
  }

  async add(eventId: string, input: GuestInput): Promise<GuestView> {
    const event = await this.writer.openEvent(eventId);
    const ticket = await this.writer.guestTicket(eventId, input.ticketTypeId);
    const listed = new Set((await this.guestOrders.listed(eventId)).map(guestKey));

    if (listed.has(guestKey(input))) {
      throw new GuestAlreadyListedError(
        input.email === ''
          ? `${fullName(input)} is already on the list.`
          : `${input.email} is already on the list.`,
      );
    }

    const emailLimit = await this.limits.limitFor(this.tenant.organizationId, 'guestEmailsPerDay');
    const id = await this.writer.withCodeRetry(() =>
      this.prisma.$transaction(async (transaction) => {
        if (input.sendEmail && input.email !== '') {
          await this.limits.consumeDaily(
            transaction,
            this.tenant.organizationId,
            'guestEmailsPerDay',
            1,
            emailLimit,
          );
        }

        const orderId = await this.writer.insert(
          transaction,
          event,
          { ...input, ticket },
          { sendEmail: input.sendEmail, guestImportId: null },
        );

        await this.audit.record(transaction, {
          organizationId: this.tenant.organizationId,
          action: 'GUEST_ADDED',
          targetId: orderId,
          targetLabel: fullName(input),
          after: {
            event: event.name,
            ticket: ticket.name,
            quantity: String(input.quantity),
            emailed: input.sendEmail ? 'yes' : 'no',
          },
        });

        return orderId;
      }, GUEST_TRANSACTION_OPTIONS),
    );

    await this.writer.issue([id], eventId);

    return toGuestView(await this.writer.findOrThrow(eventId, id));
  }

  async update(
    eventId: string,
    id: string,
    ifMatch: string | undefined,
    input: GuestUpdate,
  ): Promise<GuestView> {
    const before = await this.writer.findOrThrow(eventId, id);
    const version = parseVersion(ifMatch);
    const changed: string[] = [
      ...(['firstName', 'lastName', 'email'] as const).filter(
        (field) => before[field] !== input[field],
      ),
      ...(before.guestNote === input.note ? [] : ['note']),
    ];

    await this.prisma.$transaction(async (transaction) => {
      const isSaved = await this.guestOrders.update(
        transaction,
        { organizationId: this.tenant.organizationId, eventId, id, version },
        input,
      );

      if (!isSaved) {
        throw before.status === 'CANCELLED'
          ? new GuestRevokedError()
          : new GuestEditConflictError();
      }

      // The name is on the order, but what a door phone holds is the ticket, so the ticket has to
      // look changed for the next manifest delta to carry it.
      await this.tickets.touch(transaction, id, this.clock.now());
      await this.orders.recordEvent(transaction, {
        order: before,
        type: 'GUEST_CHANGED',
        data: { fields: changed.join(', ') },
      });
      await this.audit.record(transaction, {
        organizationId: this.tenant.organizationId,
        action: 'GUEST_CHANGED',
        targetId: id,
        targetLabel: fullName(input),
        after: { fields: changed.join(', ') || 'nothing' },
      });
    });

    this.live.publish(
      this.tenant.organizationId,
      { topic: 'orders', eventId },
      { topic: 'checkin', eventId },
    );

    return toGuestView(await this.writer.findOrThrow(eventId, id));
  }

  /** Doc 07: a guest's places always go back, because nobody paid for them. */
  async revoke(eventId: string, id: string): Promise<void> {
    await this.writer.findOrThrow(eventId, id);
    await this.prisma.$transaction(async (transaction) => {
      const order = await this.orders.lock(transaction, this.tenant.organizationId, id);

      if (order?.kind !== 'GUEST' || order.eventId !== eventId) {
        throw new GuestNotFoundError();
      }

      if (order.status === 'CANCELLED') {
        throw new GuestRevokedError();
      }

      if (order.tickets.some(({ scans }) => scans.length > 0)) {
        throw new GuestAlreadyAdmittedError();
      }

      await this.tickets.void(transaction, order.id);
      await this.holds.returnSold(
        transaction,
        order.organizationId,
        order.items.flatMap(({ poolIds, quantity }) =>
          poolIds.map((poolId) => ({ poolId, quantity })),
        ),
      );
      await this.guestOrders.revoke(transaction, order.id);
      await this.orders.recordEvent(transaction, { order, type: 'GUEST_REVOKED' });
      await this.audit.record(transaction, {
        organizationId: order.organizationId,
        action: 'GUEST_REVOKED',
        targetId: order.id,
        targetLabel: fullName(order),
        after: { tickets: String(order.tickets.length) },
      });
    });

    this.live.publish(
      this.tenant.organizationId,
      { topic: 'orders', eventId },
      { topic: 'inventory', eventId },
      { topic: 'checkin', eventId },
    );
  }

  async exportCsv(eventId: string): Promise<string> {
    const event = await this.events.find(eventId);
    const records = await this.guestOrders.listForExport(eventId);
    const csv = toCsv([
      [...GUEST_CSV_COLUMNS, 'Status', 'Checked in', 'Order'],
      ...records.map((record) => {
        const guest = toGuestView(record);

        return [
          guest.firstName,
          guest.lastName,
          guest.email,
          guest.ticketName,
          guest.quantity,
          guest.note,
          guest.status === 'ACTIVE' ? 'On the list' : 'Revoked',
          guest.checkedIn,
          guest.orderCode,
        ];
      }),
    ]);

    await this.audit.recordExport(this.prisma, {
      organizationId: this.tenant.organizationId,
      kind: 'guests',
      scopeId: eventId,
      scopeLabel: event.name,
      rows: records.length,
    });

    return csv;
  }
}
