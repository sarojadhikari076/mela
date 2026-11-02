import { Injectable } from '@nestjs/common';
import type {
  CheckinSearch,
  CheckinStats,
  CreateScan,
  ScanOutcome,
  ScanResult,
} from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';
import { z } from 'zod';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { EnvService } from '../../../core/config/env.service.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import { EventsService } from '../../events/index.js';
import { OrdersRepository } from '../../orders/index.js';
import { publicKeyFor, verifyTicket } from '../../ticketing/index.js';
import { LIVE_ADMISSION, ScansRepository } from '../infrastructure/scans.repository.js';

type DoorTicket = NonNullable<Awaited<ReturnType<ScansRepository['findTicket']>>>;

const QR = 'QR';
const MANUAL = 'MANUAL';
const CANCELLED = 'CANCELLED';

const notValid: ScanResult = {
  outcome: 'NOT_VALID',
  ticket: null,
  firstAdmission: null,
  otherEventName: null,
};

const holderOf = ({ attendeeName, order }: DoorTicket) =>
  attendeeName || `${order.firstName} ${order.lastName}`;

const toDoorTicket = (ticket: DoorTicket) => ({
  id: ticket.id,
  ticketName: ticket.name,
  holderName: holderOf(ticket),
  manualCode: ticket.manualCode,
  choices: ticket.item.choiceNames,
});

const toAdmission = (scan: { scannedAt: Date; actorName: string } | undefined) =>
  scan ? { at: scan.scannedAt.toISOString(), byName: scan.actorName } : null;

/** Doc 07's online path: the signature says a ticket is genuine, and the unique index lets it in. */
@Injectable()
export class CheckinService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scans: ScansRepository,
    private readonly orders: OrdersRepository,
    private readonly events: EventsService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /** Null unless the signature is good, so a typed-up ticket id gets nowhere. */
  private async ticketFromCredential(credential: string): Promise<DoorTicket | null> {
    const [, ticketId, keyId] = credential.split('.');

    if (!z.uuid().safeParse(ticketId).success || !ticketId || !keyId) {
      return null;
    }

    const ticket = await this.scans.findTicket(ticketId);

    if (!ticket) {
      return null;
    }

    const publicKey = publicKeyFor(this.env.get('TICKET_SIGNING_SECRET'), ticket.eventId, keyId);

    return verifyTicket(credential, publicKey) === ticket.id ? ticket : null;
  }

  private record(
    transaction: Pick<Prisma.TransactionClient, 'scan'>,
    ticket: DoorTicket,
    occurrenceId: string,
    result: ScanOutcome,
    method: string,
  ) {
    return transaction.scan.createManyAndReturn({
      data: [
        {
          organizationId: ticket.organizationId,
          eventId: ticket.eventId,
          ticketId: ticket.id,
          occurrenceId,
          result,
          method,
          actorName: this.audit.actorName,
          scannedAt: this.clock.now(),
        },
      ],
      // The unique index, which is what decides a race between two doors.
      skipDuplicates: true,
    });
  }

  /** Inserting is the check, so two devices at once can't both let someone in. */
  private async admit(ticket: DoorTicket, occurrenceId: string, method: string): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const [scan] = await this.record(transaction, ticket, occurrenceId, 'ADMITTED', method);

      if (scan) {
        await this.orders.recordEvent(transaction, {
          order: { id: ticket.orderId, organizationId: ticket.organizationId },
          type: 'TICKET_ADMITTED',
          data: { ticket: ticket.manualCode, method },
        });
      }

      return scan !== undefined;
    });
  }

  async scan(eventId: string, input: CreateScan): Promise<ScanResult> {
    const event = await this.events.find(eventId);
    const isManual = input.ticketId !== undefined;
    const ticket = input.ticketId
      ? await this.scans.findTicket(input.ticketId)
      : await this.ticketFromCredential(input.credential ?? '');

    if (!ticket || (isManual && ticket.eventId !== eventId)) {
      return notValid;
    }

    const base = { ticket: toDoorTicket(ticket), firstAdmission: null, otherEventName: null };

    if (ticket.eventId !== eventId) {
      return { ...base, outcome: 'WRONG_EVENT', otherEventName: ticket.event.name };
    }

    if (event.status === CANCELLED) {
      return { ...base, outcome: 'EVENT_CANCELLED' };
    }

    const occurrence = await this.scans.firstOccurrence(eventId);

    if (!occurrence) {
      return notValid;
    }

    const method = isManual ? MANUAL : QR;

    if (ticket.status !== 'VALID') {
      await this.record(this.prisma, ticket, occurrence.id, 'VOID', method);

      return { ...base, outcome: 'VOID' };
    }

    if (await this.admit(ticket, occurrence.id, method)) {
      return { ...base, outcome: 'ADMITTED' };
    }

    await this.record(this.prisma, ticket, occurrence.id, 'ALREADY_ADMITTED', method);

    const again = await this.scans.findTicket(ticket.id);

    return {
      ...base,
      outcome: 'ALREADY_ADMITTED',
      firstAdmission: toAdmission(again?.scans[0]),
    };
  }

  async search(eventId: string, q: string): Promise<CheckinSearch> {
    await this.events.find(eventId);

    const tickets = await this.scans.search(eventId, q);

    return {
      items: tickets.map((ticket) => ({
        ...toDoorTicket(ticket),
        buyerName: `${ticket.order.firstName} ${ticket.order.lastName}`,
        orderCode: ticket.order.code,
        status: ticket.status,
        admission: toAdmission(ticket.scans[0]),
      })),
    };
  }

  async stats(eventId: string): Promise<CheckinStats> {
    await this.events.find(eventId);

    return this.scans.stats(eventId);
  }

  /** Doing it twice changes nothing, because only a live admission can be undone. */
  async undo(eventId: string, ticketId: string): Promise<void> {
    await this.events.find(eventId);

    const organizationId = this.tenant.organizationId;

    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.scan.updateMany({
        where: { organizationId, eventId, ticketId, ...LIVE_ADMISSION },
        data: { voidedAt: this.clock.now(), voidedByName: this.audit.actorName },
      });
      const ticket =
        count > 0 && (await transaction.issuedTicket.findUnique({ where: { id: ticketId } }));

      if (ticket) {
        await this.orders.recordEvent(transaction, {
          order: { id: ticket.orderId, organizationId },
          type: 'TICKET_ADMISSION_UNDONE',
          data: { ticket: ticket.manualCode },
        });
      }
    });
  }
}
