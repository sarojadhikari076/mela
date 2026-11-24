import type {
  AddedPeople,
  CheckinSearch,
  CheckinStats,
  CreateScan,
  ScanResult,
  SyncResult,
  SyncScans,
} from '@mela/contracts';
import { chooseGate, isUuid } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { OrdersRepository } from '../../orders/index.js';
import { TicketKeys, verifyTicket } from '../../ticketing/index.js';
import {
  AdmissionNotFoundError,
  GateNotAssignedError,
  GateNotFoundError,
  GateRequiredError,
  PassFullError,
  PeopleAbovePassError,
} from '../domain/checkin-errors.js';
import { GatesRepository } from '../infrastructure/gates.repository.js';
import { LIVE_ADMISSION, ScansRepository } from '../infrastructure/scans.repository.js';

import { DoorEventsService } from './door-events.service.js';
import { ScanJudge, type ScanGates } from './scan-judge.js';
import { notValid, replayOf, toAdmission, toDoorTicket, type DoorTicket } from './scan-results.js';

/** A device clock can be wrong. A scan can't be in the future, or older than this. */
const OLDEST_SYNC_MS = 7 * 24 * 60 * 60 * 1000;

/** The door's use cases: a scan, a sync, a search, the counts and an undo. `ScanJudge` decides. */
@Injectable()
export class CheckinService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scans: ScansRepository,
    private readonly gates: GatesRepository,
    private readonly doorEvents: DoorEventsService,
    private readonly scanJudge: ScanJudge,
    private readonly orders: OrdersRepository,
    private readonly events: EventsService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly keys: TicketKeys,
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

    // A key that is retired, or never was, verifies nothing (decision 1060).
    const publicKey = this.keys.publicKey(ticket.eventId, keyId);

    return publicKey !== null && verifyTicket(credential, publicKey) === ticket.id ? ticket : null;
  }

  /** Throws for a scan that can't be judged at all: no gate, a closed gate, or someone else's. */
  async gateFor(eventId: string, gateId: string | undefined): Promise<ScanGates> {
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

  /**
   * A repeat of a scan already recorded answers as it did, rather than as a second scan. The
   * device's id is unique within the event (decision 1065), so the replay is looked for there.
   */
  private async replay(eventId: string, clientId: string): Promise<ScanResult | null> {
    const earlier = await this.scans.findByClientId(eventId, clientId);
    const ticket = earlier && (await this.scans.findTicket(earlier.ticketId));

    return earlier && ticket ? replayOf(earlier, ticket) : null;
  }

  async scan(eventId: string, input: CreateScan): Promise<ScanResult> {
    const event = await this.events.find(eventId);
    const replayed = input.clientId ? await this.replay(eventId, input.clientId) : null;

    if (replayed) {
      return replayed;
    }

    const isManual = input.ticketId !== undefined;
    const [gate, door, ticket] = await Promise.all([
      this.gateFor(eventId, input.gateId),
      this.scanJudge.doorContext(event),
      input.ticketId
        ? this.scans.findTicket(input.ticketId)
        : this.ticketFromCredential(input.credential ?? ''),
    ]);

    if (!ticket || (isManual && ticket.eventId !== eventId)) {
      return notValid;
    }

    // A ticket admits one; a household's pass up to its N (decision 930). The door is told now,
    // with signal, rather than an admission written that the database would refuse.
    const people = input.people ?? 1;

    if (people > ticket.admits) {
      throw new PeopleAbovePassError();
    }

    const result = await this.scanJudge.judge(
      ticket,
      {
        method: isManual ? 'MANUAL' : 'QR',
        clientId: input.clientId,
        deviceId: input.deviceId,
        people,
      },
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
      this.scanJudge.doorContext(event),
      this.scans.findByClientIds(eventId, clientIds),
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
              ? await this.scanJudge.judge(
                  ticket,
                  {
                    method: scan.method,
                    clientId: scan.clientId,
                    deviceId,
                    isOffline: true,
                    scannedAt,
                    // They have walked in: a phone that counted more than the pass admits is
                    // held to what it admits rather than refused (decision 930).
                    people: Math.min(scan.people ?? 1, ticket.admits),
                  },
                  { open: gates, gate: gates.find(({ id }) => id === scan.gateId) ?? null },
                  door,
                )
              : notValid),
      );
    }

    const conflicts = await this.scans.conflictsAmong(eventId, clientIds);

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

    const [{ admitted, arrived, total, conflicts, byGate }, gates] = await Promise.all([
      this.scans.stats(eventId),
      this.gates.list(eventId, true),
    ]);

    return {
      admitted,
      arrived,
      total,
      conflicts,
      byGate: byGate.map(({ gateId, _count }) => ({
        gateId,
        name: gates.find(({ id }) => id === gateId)?.name ?? 'No gate',
        admitted: _count._all,
      })),
    };
  }

  /**
   * Late arrivals of a household already in, added to its admission, online only: another door
   * has to know before it means anything, as an undo does (decision 930). Up to what the pass
   * admits, in one conditional statement, so two doors adding at once can't pass it.
   */
  async addPeople(eventId: string, scanId: string, people: number): Promise<AddedPeople> {
    await this.events.find(eventId);

    const added = isUuid(scanId) && (await this.scans.addPeople(eventId, scanId, people));
    const admission = isUuid(scanId) ? await this.scans.liveAdmission(eventId, scanId) : null;

    if (!admission) {
      throw new AdmissionNotFoundError();
    }

    if (!added) {
      throw new PassFullError();
    }

    this.published(eventId);

    return { people: admission.people, admits: admission.ticket.admits };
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
        count > 0 ? await transaction.issuedTicket.findUnique({ where: { id: ticketId } }) : null;

      if (ticket !== null) {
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
