import { Injectable } from '@nestjs/common';
import {
  GUEST_CSV_COLUMNS,
  type ConfirmGuestImport,
  type EventView,
  type GuestImportPreview,
  type GuestImportRequest,
  type GuestImportResult,
  type GuestInput,
  type GuestList,
  type GuestUpdate,
  type GuestView,
  type ListGuestsQuery,
} from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';
import { PRICING_VERSION } from '@ticketpulse/pricing';
import { z } from 'zod';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { toCsv } from '../../../core/http/csv.js';
import { parseVersion } from '../../../core/http/if-match.js';
import { toPage } from '../../../core/http/pagination.js';
import { LivePublisher } from '../../../core/live/live.publisher.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import { BasketService, type GuestTicketOption } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { HoldsService, InsufficientCapacityError } from '../../inventory/index.js';
import {
  GuestOrdersRepository,
  newOrderCode,
  OrdersRepository,
  type GuestOrderRecord,
} from '../../orders/index.js';
import { TicketsRepository } from '../../ticketing/index.js';
import { parseCsv } from '../domain/csv.js';
import {
  GuestAlreadyAdmittedError,
  GuestAlreadyListedError,
  GuestEditConflictError,
  GuestImportInvalidError,
  GuestListClosedError,
  GuestNotFoundError,
  GuestRevokedError,
  GuestTicketNotAllowedError,
} from '../domain/guest-errors.js';
import { guestKey, readGuestRows } from '../domain/guest-rows.js';
import { GuestImportsRepository } from '../infrastructure/guest-imports.repository.js';

const UNIQUE_VIOLATION = 'P2002';
const CODE_ATTEMPTS = 3;
/** A large upload writes a few thousand rows in one transaction, so it gets longer than a sale. */
const TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 120_000 };
const CLOSED_STATUSES = new Set(['CANCELLED', 'ARCHIVED']);

type NewGuest = Pick<GuestInput, 'firstName' | 'lastName' | 'email' | 'note' | 'quantity'> & {
  ticket: GuestTicketOption;
};

function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === UNIQUE_VIOLATION;
}

function toView(record: GuestOrderRecord): GuestView {
  const [item] = record.items;

  return {
    id: record.id,
    orderCode: record.code,
    firstName: record.firstName,
    lastName: record.lastName,
    email: record.email,
    note: record.guestNote,
    ticketTypeId: item?.ticketTypeId ?? record.id,
    ticketName: item?.nameSnapshot ?? '',
    quantity: item?.quantity ?? 0,
    status: record.status === 'CANCELLED' ? 'REVOKED' : 'ACTIVE',
    checkedIn: record.tickets.filter(({ scans }) => scans.length > 0).length,
    isEmailed: record.emailSentAt !== null,
    importName: record.guestImport?.fileName ?? null,
    addedAt: record.createdAt.toISOString(),
    version: record.version,
  };
}

const fullName = ({ firstName, lastName }: { firstName: string; lastName: string }) =>
  `${firstName} ${lastName}`.trim();

/**
 * Doc 07: a guest is an order nobody paid for. It takes its places like a sale, through the same
 * conditional update, and its tickets come from the same code, so the door can't tell them apart.
 * Nothing here counts as a sale (decision 237).
 */
@Injectable()
export class GuestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly guestOrders: GuestOrdersRepository,
    private readonly orders: OrdersRepository,
    private readonly tickets: TicketsRepository,
    private readonly holds: HoldsService,
    private readonly basket: BasketService,
    private readonly events: EventsService,
    private readonly imports: GuestImportsRepository,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
    private readonly live: LivePublisher,
  ) {}

  async list(eventId: string, query: ListGuestsQuery): Promise<GuestList> {
    await this.events.find(eventId);

    const { rows, total, active } = await this.guestOrders.page(eventId, query);

    return { ...toPage(rows.map(toView), total, query), activeTickets: active };
  }

  /** Guests can be added from the draft until the event ends, while it can still be attended. */
  private async openEvent(eventId: string): Promise<EventView> {
    const event = await this.events.find(eventId);

    if (CLOSED_STATUSES.has(event.status)) {
      throw new GuestListClosedError(`The event is ${event.status.toLowerCase()}.`);
    }

    if (Date.parse(event.endsAt) <= this.clock.now().getTime()) {
      throw new GuestListClosedError('The event has ended.');
    }

    return event;
  }

  private async findOrThrow(eventId: string, id: string): Promise<GuestOrderRecord> {
    const record = z.uuid().safeParse(id).success ? await this.guestOrders.find(eventId, id) : null;

    if (!record) {
      throw new GuestNotFoundError();
    }

    return record;
  }

  /** Takes the places, then writes the order and its outbox event, all in the caller's transaction. */
  private async insert(
    transaction: Prisma.TransactionClient,
    event: EventView,
    { ticket, quantity, ...guest }: NewGuest,
    extra: { sendEmail: boolean; guestImportId: string | null },
  ): Promise<string> {
    const { organizationId } = this.tenant;

    await this.holds.takeSold(
      transaction,
      organizationId,
      ticket.poolIds.map((poolId) => ({ poolId, quantity })),
    );

    return this.orders.create(transaction, {
      kind: 'GUEST',
      organizationId,
      eventId: event.id,
      checkoutId: null,
      code: newOrderCode(),
      firstName: guest.firstName,
      lastName: guest.lastName,
      email: guest.email,
      guestNote: guest.note,
      sendEmail: extra.sendEmail,
      guestImportId: extra.guestImportId,
      subtotalMinor: 0,
      discountMinor: 0,
      buyerFeeMinor: 0,
      vatMinor: 0,
      totalMinor: 0,
      platformFeeMinor: 0,
      currency: ticket.currency,
      feeMode: event.feeMode,
      vatRateBp: 0,
      pricingVersion: PRICING_VERSION,
      paidAt: this.clock.now(),
      items: [
        {
          ticketTypeId: ticket.id,
          nameSnapshot: ticket.name,
          itemType: 'ADMISSION',
          choiceNames: [],
          poolIds: ticket.poolIds,
          unitPriceMinor: 0,
          quantity,
          discountMinor: 0,
          buyerFeeMinor: 0,
          vatRateBp: 0,
          answers: [],
          attendees: [],
        },
      ],
      answers: [],
    });
  }

  /** An order code can clash, very rarely, and then the whole write is tried again. */
  private async withCodeRetry<T>(write: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await write();
      } catch (error) {
        if (!isUniqueViolation(error) || attempt === CODE_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  /**
   * Straight after the commit, so the door and the attendee list have them at once. The outbox
   * handler issues them too, which changes nothing, if this process stops first.
   */
  private async issue(orderIds: readonly string[], eventId: string): Promise<void> {
    for (const orderId of orderIds) {
      const order = await this.orders.find(orderId);

      if (order) {
        await this.tickets.issue(order);
      }
    }

    this.live.publish(
      this.tenant.organizationId,
      { topic: 'orders', eventId },
      { topic: 'inventory', eventId },
      { topic: 'checkin', eventId },
    );
  }

  private async guestTicket(eventId: string, ticketTypeId: string): Promise<GuestTicketOption> {
    const ticket = (await this.basket.guestTickets(eventId)).find(({ id }) => id === ticketTypeId);

    if (!ticket || ticket.poolIds.length === 0) {
      throw new GuestTicketNotAllowedError();
    }

    return ticket;
  }

  async add(eventId: string, input: GuestInput): Promise<GuestView> {
    const event = await this.openEvent(eventId);
    const ticket = await this.guestTicket(eventId, input.ticketTypeId);
    const listed = new Set((await this.guestOrders.listed(eventId)).map(guestKey));

    if (listed.has(guestKey(input))) {
      throw new GuestAlreadyListedError(
        input.email === ''
          ? `${fullName(input)} is already on the list.`
          : `${input.email} is already on the list.`,
      );
    }

    const id = await this.withCodeRetry(() =>
      this.prisma.$transaction(async (transaction) => {
        const orderId = await this.insert(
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
      }, TRANSACTION_OPTIONS),
    );

    await this.issue([id], eventId);

    return toView(await this.findOrThrow(eventId, id));
  }

  async update(
    eventId: string,
    id: string,
    ifMatch: string | undefined,
    input: GuestUpdate,
  ): Promise<GuestView> {
    const before = await this.findOrThrow(eventId, id);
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

    return toView(await this.findOrThrow(eventId, id));
  }

  /** Doc 07: a guest's places always go back, because nobody paid for them. */
  async revoke(eventId: string, id: string): Promise<void> {
    await this.findOrThrow(eventId, id);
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

  /** Two example rows that use one of this event's own tickets, so it imports as it is. */
  async template(eventId: string): Promise<string> {
    await this.events.find(eventId);

    const [ticket] = await this.basket.guestTickets(eventId);
    const name = ticket?.name ?? '';

    return toCsv([
      GUEST_CSV_COLUMNS,
      ['Jo', 'Bloggs', 'jo@example.com', name, 2, 'Plus one'],
      ['Sam', 'Taylor', '', name, 1, 'Press'],
    ]);
  }

  async exportCsv(eventId: string): Promise<string> {
    const event = await this.events.find(eventId);
    const records = await this.guestOrders.listForExport(eventId);
    const csv = toCsv([
      [...GUEST_CSV_COLUMNS, 'Status', 'Checked in', 'Order'],
      ...records.map((record) => {
        const guest = toView(record);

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

  /** Read and checked again on every call, so a confirm never trusts what a preview said. */
  async preview(
    eventId: string,
    { csv, ticketTypeId }: GuestImportRequest,
  ): Promise<GuestImportPreview> {
    await this.openEvent(eventId);

    const [tickets, listed] = await Promise.all([
      this.basket.guestTickets(eventId),
      this.guestOrders.listed(eventId),
    ]);
    const { rows, fileProblem } = readGuestRows(parseCsv(csv), tickets, ticketTypeId, listed);
    const ready = rows.filter(({ status }) => status === 'READY');
    const capacity = tickets.flatMap(({ id, name, available }) => {
      const needed = ready
        .filter((row) => row.ticketTypeId === id)
        .reduce((sum, row) => sum + row.quantity, 0);

      return needed === 0 ? [] : [{ ticketTypeId: id, ticketName: name, needed, available }];
    });

    return {
      rows,
      ready: ready.length,
      duplicates: rows.filter(({ status }) => status === 'DUPLICATE').length,
      errors: rows.filter(({ status }) => status === 'ERROR').length,
      tickets: ready.reduce((sum, { quantity }) => sum + quantity, 0),
      capacity,
      fits: capacity.every(({ needed, available }) => needed <= available),
      fileProblem,
    };
  }

  /**
   * Every ready row, or none: a file that runs out of places partway adds nobody, so it can be
   * fixed and sent again. The client key makes a repeated confirm return the first result.
   */
  async confirmImport(eventId: string, input: ConfirmGuestImport): Promise<GuestImportResult> {
    const earlier = await this.imports.find(eventId, input.clientKey);

    if (earlier) {
      return {
        id: earlier.id,
        guests: earlier.guests,
        tickets: earlier.tickets,
        skipped: earlier.skipped,
      };
    }

    const event = await this.openEvent(eventId);
    const preview = await this.preview(eventId, input);

    if (preview.fileProblem) {
      throw new GuestImportInvalidError(preview.fileProblem);
    }

    const short = preview.capacity.find(({ needed, available }) => needed > available);

    if (short) {
      throw new InsufficientCapacityError(
        `${short.ticketName} has ${String(short.available)} places left, and this file needs ${String(short.needed)}.`,
      );
    }

    const tickets = new Map(
      (await this.basket.guestTickets(eventId)).map((ticket) => [ticket.id, ticket]),
    );
    const ready = preview.rows.filter(({ status }) => status === 'READY');
    const { id, orderIds } = await this.withCodeRetry(() =>
      this.prisma.$transaction(async (transaction) => {
        const record = await this.imports.create(transaction, {
          organizationId: this.tenant.organizationId,
          eventId,
          clientKey: input.clientKey,
          fileName: input.fileName,
          guests: ready.length,
          tickets: preview.tickets,
          skipped: preview.rows.length - ready.length,
          sendEmail: input.sendEmail,
          actorName: this.audit.actorName,
        });
        const created: string[] = [];

        for (const row of ready) {
          const ticket = row.ticketTypeId === null ? undefined : tickets.get(row.ticketTypeId);

          if (!ticket) {
            throw new GuestTicketNotAllowedError();
          }

          created.push(
            await this.insert(
              transaction,
              event,
              { ...row, ticket },
              { sendEmail: input.sendEmail && row.email !== '', guestImportId: record.id },
            ),
          );
        }

        await this.audit.record(transaction, {
          organizationId: this.tenant.organizationId,
          action: 'GUESTS_IMPORTED',
          targetId: record.id,
          targetLabel: input.fileName,
          after: {
            event: event.name,
            guests: String(record.guests),
            tickets: String(record.tickets),
            skipped: String(record.skipped),
            emailed: input.sendEmail ? 'yes' : 'no',
          },
        });

        return { id: record.id, orderIds: created };
      }, TRANSACTION_OPTIONS),
    ).catch(async (error: unknown) => {
      // Someone confirmed the same upload at the same moment, and theirs went first.
      const winner = isUniqueViolation(error)
        ? await this.imports.find(eventId, input.clientKey)
        : null;

      if (!winner) {
        throw error;
      }

      return { id: winner.id, orderIds: [] };
    });

    await this.issue(orderIds, eventId);

    const saved = await this.imports.find(eventId, input.clientKey);

    return {
      id,
      guests: saved?.guests ?? orderIds.length,
      tickets: saved?.tickets ?? preview.tickets,
      skipped: saved?.skipped ?? preview.rows.length - ready.length,
    };
  }
}
