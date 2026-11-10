import type {
  CheckinSearch,
  CheckinStats,
  CreateScan,
  EntryWindow,
  EventView,
  ScanOutcome,
  ScanResult,
  SyncResult,
  SyncScans,
} from '@mela/contracts';
import {
  admitsTicketType,
  chooseGate,
  entryWindowFor,
  gatesFor,
  isUuid,
  isWithinEntryWindow,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { TicketTypesService } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { OrdersRepository } from '../../orders/index.js';
import { publicKeyFor, verifyTicket } from '../../ticketing/index.js';
import {
  GateNotAssignedError,
  GateNotFoundError,
  GateRequiredError,
} from '../domain/checkin-errors.js';
import { GatesRepository } from '../infrastructure/gates.repository.js';
import { LIVE_ADMISSION, ScansRepository } from '../infrastructure/scans.repository.js';

import { DoorEventsService } from './door-events.service.js';

type DoorTicket = NonNullable<Awaited<ReturnType<ScansRepository['findTicket']>>>;
type Admission = { scannedAt: Date; actorName: string; gate: { name: string } | null };
type Gates = Awaited<ReturnType<CheckinService['gateFor']>>;
/** A scan already on record, which a repeat answers from. */
type EarlierScan = { result: string };

/** What judging any ticket at an event needs, read once however many scans there are. */
type DoorContext = {
  eventId: string;
  status: string;
  occurrenceId: string | null;
  windows: EntryWindow[];
};

/** Where a scan happened, and how. Recorded with every row it writes. */
export type ScanContext = {
  occurrenceId: string;
  gateId: string | null;
  method: 'QR' | 'MANUAL';
  clientId?: string;
  deviceId?: string;
  isOffline?: boolean;
  scannedAt?: Date;
};

const CANCELLED = 'CANCELLED';
/** A device clock can be wrong. A scan can't be in the future, or older than this. */
const OLDEST_SYNC_MS = 7 * 24 * 60 * 60 * 1000;

const notValid: ScanResult = {
  outcome: 'NOT_VALID',
  ticket: null,
  firstAdmission: null,
  otherEventName: null,
  allowedGateNames: [],
  entryWindow: null,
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

/** What a repeat of `earlier` answers: the same outcome, and whose admission it lost to. */
function replayOf(earlier: EarlierScan, ticket: DoorTicket): ScanResult {
  return {
    outcome: earlier.result as ScanOutcome,
    ticket: toDoorTicket(ticket),
    firstAdmission: earlier.result === 'ADMITTED' ? null : toAdmission(ticket.scans[0]),
    otherEventName: null,
    allowedGateNames: [],
    entryWindow: null,
  };
}

const toAdmission = (scan: Admission | undefined) =>
  scan
    ? {
        at: scan.scannedAt.toISOString(),
        byName: scan.actorName,
        gateName: scan.gate?.name ?? null,
      }
    : null;

/** Doc 07's online path: the signature says a ticket is genuine, and the unique index lets it in. */
@Injectable()
export class CheckinService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scans: ScansRepository,
    private readonly gates: GatesRepository,
    private readonly doorEvents: DoorEventsService,
    private readonly orders: OrdersRepository,
    private readonly events: EventsService,
    private readonly ticketTypes: TicketTypesService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly env: EnvService,
    private readonly clock: Clock,
    private readonly live: LivePublisher,
  ) {}

  /** Null unless the signature is good, so a typed-up ticket id gets nowhere. */
  private async ticketFromCredential(credential: string): Promise<DoorTicket | null> {
    const [, ticketId, keyId] = credential.split('.');

    if (!ticketId || !keyId || !isUuid(ticketId)) {
      return null;
    }

    const ticket = await this.scans.findTicketAnywhere(
      this.prisma,
      this.tenant.organizationId,
      ticketId,
    );

    if (!ticket) {
      return null;
    }

    const publicKey = publicKeyFor(this.env.get('TICKET_SIGNING_SECRET'), ticket.eventId, keyId);

    return verifyTicket(credential, publicKey) === ticket.id ? ticket : null;
  }

  private record(
    transaction: Pick<Prisma.TransactionClient, 'scan'>,
    ticket: DoorTicket,
    context: ScanContext,
    result: ScanOutcome,
    isConflict = false,
  ) {
    const { occurrenceId, gateId, method, clientId, deviceId, isOffline, scannedAt } = context;

    return transaction.scan.createManyAndReturn({
      data: [
        {
          organizationId: ticket.organizationId,
          eventId: ticket.eventId,
          ticketId: ticket.id,
          occurrenceId,
          gateId,
          result,
          method,
          actorName: this.audit.actorName,
          clientId: clientId ?? null,
          deviceId: deviceId ?? null,
          isOffline: isOffline ?? false,
          isConflict,
          scannedAt: scannedAt ?? this.clock.now(),
        },
      ],
      // The unique index decides a race between two doors, and `client_id` a repeat.
      skipDuplicates: true,
    });
  }

  /** Inserting is the check, so two devices at once can't both let someone in. */
  private async admit(ticket: DoorTicket, context: ScanContext): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const [scan] = await this.record(transaction, ticket, context, 'ADMITTED');

      if (scan) {
        await this.orders.recordEvent(transaction, {
          order: { id: ticket.orderId, organizationId: ticket.organizationId },
          type: 'TICKET_ADMITTED',
          data: {
            ticket: ticket.manualCode,
            method: context.method,
            ...(context.isOffline && { offline: 'true' }),
          },
        });
      }

      return scan !== undefined;
    });
  }

  /** Throws for a scan that can't be judged at all: no gate, a closed gate, or someone else's. */
  async gateFor(eventId: string, gateId: string | undefined) {
    const open = await this.gates.list(eventId);
    const choice = chooseGate(open, gateId, await this.doorEvents.assignedGates(eventId));

    switch (choice.kind) {
      case 'required':
        throw new GateRequiredError();
      case 'unknown':
        throw new GateNotFoundError();
      case 'not-allowed':
        throw new GateNotAssignedError();
      case 'none':
        return { open, gate: null };
      case 'gate':
        return { open, gate: choice.gate };
    }
  }

  private async doorContext(event: EventView): Promise<DoorContext> {
    const [occurrence, windows] = await Promise.all([
      this.scans.firstOccurrence(event.id),
      this.ticketTypes.entryWindows(event.id),
    ]);

    return {
      eventId: event.id,
      status: event.status,
      occurrenceId: occurrence?.id ?? null,
      windows,
    };
  }

  /**
   * One ticket, judged at one gate. Shared by a live scan and an offline one being synced, which
   * differ only in what they record and in calling a lost race a conflict.
   */
  private async judge(
    ticket: DoorTicket,
    context: Omit<ScanContext, 'occurrenceId' | 'gateId'>,
    { open, gate }: Gates,
    { eventId, status, occurrenceId, windows }: DoorContext,
  ): Promise<ScanResult> {
    const base = {
      ticket: toDoorTicket(ticket),
      firstAdmission: null,
      otherEventName: null,
      allowedGateNames: [],
      entryWindow: null,
    };

    if (ticket.eventId !== eventId) {
      return { ...base, outcome: 'WRONG_EVENT', otherEventName: ticket.event.name };
    }

    if (status === CANCELLED) {
      return { ...base, outcome: 'EVENT_CANCELLED' };
    }

    if (occurrenceId === null) {
      return notValid;
    }

    const where = { ...context, occurrenceId, gateId: gate?.id ?? null };

    if (ticket.status !== 'VALID') {
      // Offline, the door didn't know it had been refunded, so someone may be in on it.
      await this.record(this.prisma, ticket, where, 'VOID', context.isOffline);

      return { ...base, outcome: 'VOID' };
    }

    if (gate && !admitsTicketType(gate, ticket.item.ticketTypeId)) {
      await this.record(this.prisma, ticket, where, 'WRONG_GATE');

      return {
        ...base,
        outcome: 'WRONG_GATE',
        allowedGateNames: gatesFor(open, ticket.item.ticketTypeId),
      };
    }

    const window = entryWindowFor(windows, ticket.item.ticketTypeId);

    // When the person arrived, not when the scan reached us, so a scan made with no signal is
    // judged by the window it was really inside. Before admitting, so nobody goes in on the
    // wrong day and nothing has to be undone.
    if (!isWithinEntryWindow(window, context.scannedAt ?? this.clock.now())) {
      await this.record(this.prisma, ticket, where, 'OUTSIDE_WINDOW', context.isOffline);

      return {
        ...base,
        outcome: 'OUTSIDE_WINDOW',
        entryWindow: { from: window?.from ?? null, until: window?.until ?? null },
      };
    }

    if (await this.admit(ticket, where)) {
      return { ...base, outcome: 'ADMITTED' };
    }

    // Offline, nobody at this door could have known, so staff are shown it after sync.
    await this.record(this.prisma, ticket, where, 'ALREADY_ADMITTED', context.isOffline);

    return {
      ...base,
      outcome: 'ALREADY_ADMITTED',
      firstAdmission: toAdmission((await this.scans.firstAdmission(ticket.id)) ?? undefined),
    };
  }

  /** A repeat of a scan already recorded answers as it did, rather than as a second scan. */
  private async replay(clientId: string): Promise<ScanResult | null> {
    const earlier = await this.scans.findByClientId(clientId);
    const ticket = earlier && (await this.scans.findTicket(earlier.ticketId));

    return earlier && ticket ? replayOf(earlier, ticket) : null;
  }

  async scan(eventId: string, input: CreateScan): Promise<ScanResult> {
    const event = await this.events.find(eventId);
    const replayed = input.clientId ? await this.replay(input.clientId) : null;

    if (replayed) {
      return replayed;
    }

    const isManual = input.ticketId !== undefined;
    const [gate, door, ticket] = await Promise.all([
      this.gateFor(eventId, input.gateId),
      this.doorContext(event),
      input.ticketId
        ? this.scans.findTicket(input.ticketId)
        : this.ticketFromCredential(input.credential ?? ''),
    ]);

    if (!ticket || (isManual && ticket.eventId !== eventId)) {
      return notValid;
    }

    const result = await this.judge(
      ticket,
      { method: isManual ? 'MANUAL' : 'QR', clientId: input.clientId, deviceId: input.deviceId },
      gate,
      door,
    );

    this.published(eventId);

    return result;
  }

  /** Arrivals and the order's timeline both change, even when someone is turned away. */
  private published(eventId: string): void {
    this.live.publish(
      this.tenant.organizationId,
      { topic: 'checkin', eventId },
      { topic: 'orders', eventId },
    );
  }

  /**
   * Scans made with no signal, judged now as if they'd just happened. A device sends each until it
   * gets an answer, and `client_id` makes the second time a replay. A gate is taken as it was then,
   * closed or not, because the person has already walked through it.
   *
   * Everything a judgement reads is read once for the batch, so 500 scans cost their writes and a
   * handful of reads, not a dozen reads apiece. They are still judged one after another, in the
   * order they were made, so a ticket scanned twice in one batch is admitted once.
   */
  async sync(eventId: string, { deviceId, scans }: SyncScans): Promise<SyncResult> {
    const event = await this.events.find(eventId);
    const clientIds = scans.map(({ clientId }) => clientId);
    const [gates, door, earlier] = await Promise.all([
      this.gates.list(eventId, true),
      this.doorContext(event),
      this.scans.findByClientIds(clientIds),
    ]);
    const tickets = await this.scans.findTickets([
      ...new Set([...scans, ...earlier].map(({ ticketId }) => ticketId)),
    ]);
    const ticketById = new Map(tickets.map((ticket) => [ticket.id, ticket]));
    const earlierById = new Map(earlier.map((scan) => [scan.clientId, scan]));
    // A scan sent twice in one batch answers as the first did.
    const answered = new Map<string, ScanResult>();
    const now = this.clock.now().getTime();

    for (const scan of scans) {
      const before = earlierById.get(scan.clientId);
      const beforeTicket = before && ticketById.get(before.ticketId);
      const ticket = ticketById.get(scan.ticketId);
      const scannedAt = new Date(
        Math.min(now, Math.max(now - OLDEST_SYNC_MS, Date.parse(scan.scannedAt))),
      );

      answered.set(
        scan.clientId,
        answered.get(scan.clientId) ??
          (before && beforeTicket
            ? replayOf(before, beforeTicket)
            : ticket
              ? await this.judge(
                  ticket,
                  {
                    method: scan.method,
                    clientId: scan.clientId,
                    deviceId,
                    isOffline: true,
                    scannedAt,
                  },
                  { open: gates, gate: gates.find(({ id }) => id === scan.gateId) ?? null },
                  door,
                )
              : notValid),
      );
    }

    const conflicts = await this.scans.conflictsAmong(clientIds);

    if (scans.length > 0) {
      this.published(eventId);
    }

    return {
      results: scans.map(({ clientId }) => {
        const { outcome, firstAdmission } = answered.get(clientId) ?? notValid;

        return { clientId, outcome, isConflict: conflicts.has(clientId), firstAdmission };
      }),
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

    const [{ admitted, total, conflicts, byGate }, gates] = await Promise.all([
      this.scans.stats(eventId),
      this.gates.list(eventId, true),
    ]);

    return {
      admitted,
      total,
      conflicts,
      byGate: byGate.map(({ gateId, _count }) => ({
        gateId,
        name: gates.find(({ id }) => id === gateId)?.name ?? 'No gate',
        admitted: _count._all,
      })),
    };
  }

  /** Doing it twice changes nothing, because only a live admission can be undone. */
  async undo(eventId: string, ticketId: string): Promise<void> {
    await this.events.find(eventId);

    // An id that isn't one names no admission, which is the answer for any ticket never let in.
    if (!isUuid(ticketId)) {
      return;
    }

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

    this.published(eventId);
  }
}
