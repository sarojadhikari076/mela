import type { EntryWindow, EventView, GateRule, ScanOutcome, ScanResult } from '@mela/contracts';
import { admitsTicketType, entryWindowFor, gatesFor, isWithinEntryWindow } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { TicketTypesService } from '../../catalog/index.js';
import { OrdersRepository } from '../../orders/index.js';
import { ScansRepository } from '../infrastructure/scans.repository.js';

import { notValid, toAdmission, toDoorTicket, type DoorTicket } from './scan-results.js';

/** The gates a scan is judged against: every open one, and the one it was made at, if any. */
export type ScanGates = { open: readonly GateRule[]; gate: GateRule | null };

/** What judging any ticket at an event needs, read once however many scans there are. */
export type DoorContext = {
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
  /** How many came in on it: 1 for a ticket, up to N for a household's pass (decision 930). */
  people?: number;
};

type Answer = Omit<ScanResult, 'outcome'>;

const CANCELLED = 'CANCELLED';

/**
 * One ticket, judged at one gate, and the scan that says so written down. Shared by a live scan and
 * an offline one being synced, which differ only in what they record and in calling a lost race a
 * conflict. Doc 07: the signature says a ticket is genuine, and the unique index lets it in.
 */
@Injectable()
export class ScanJudge {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scans: ScansRepository,
    private readonly orders: OrdersRepository,
    private readonly ticketTypes: TicketTypesService,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
  ) {}

  async doorContext(event: EventView): Promise<DoorContext> {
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

  async judge(
    ticket: DoorTicket,
    context: Omit<ScanContext, 'occurrenceId' | 'gateId'>,
    gates: ScanGates,
    { eventId, status, occurrenceId, windows }: DoorContext,
  ): Promise<ScanResult> {
    const answer: Answer = {
      ticket: toDoorTicket(ticket),
      firstAdmission: null,
      otherEventName: null,
      allowedGateNames: [],
      entryWindow: null,
      admission: null,
    };

    if (ticket.eventId !== eventId) {
      return { ...answer, outcome: 'WRONG_EVENT', otherEventName: ticket.event.name };
    }

    if (status === CANCELLED) {
      return { ...answer, outcome: 'EVENT_CANCELLED' };
    }

    if (occurrenceId === null) {
      return notValid;
    }

    const where = { ...context, occurrenceId, gateId: gates.gate?.id ?? null };

    return (
      (await this.refusal(ticket, where, gates, windows, answer)) ??
      this.admission(ticket, where, answer)
    );
  }

  /** Why this ticket can't go in here, recorded; null when nothing stands in its way. */
  private async refusal(
    ticket: DoorTicket,
    where: ScanContext,
    { open, gate }: ScanGates,
    windows: EntryWindow[],
    answer: Answer,
  ): Promise<ScanResult | null> {
    if (ticket.status !== 'VALID') {
      // Offline, the door didn't know it had been refunded, so someone may be in on it.
      await this.record(this.prisma, ticket, where, 'VOID', where.isOffline);

      return { ...answer, outcome: 'VOID' };
    }

    if (gate && !admitsTicketType(gate, ticket.item.ticketTypeId)) {
      await this.record(this.prisma, ticket, where, 'WRONG_GATE');

      return {
        ...answer,
        outcome: 'WRONG_GATE',
        allowedGateNames: gatesFor(open, ticket.item.ticketTypeId),
      };
    }

    const window = entryWindowFor(windows, ticket.item.ticketTypeId);

    // When the person arrived, not when the scan reached us, so a scan made with no signal is
    // judged by the window it was really inside. Before admitting, so nobody goes in on the
    // wrong day and nothing has to be undone.
    if (!isWithinEntryWindow(window, where.scannedAt ?? this.clock.now())) {
      await this.record(this.prisma, ticket, where, 'OUTSIDE_WINDOW', where.isOffline);

      return {
        ...answer,
        outcome: 'OUTSIDE_WINDOW',
        entryWindow: { from: window?.from ?? null, until: window?.until ?? null },
      };
    }

    return null;
  }

  private async admission(
    ticket: DoorTicket,
    where: ScanContext,
    answer: Answer,
  ): Promise<ScanResult> {
    const admitted = await this.admit(ticket, where);

    if (admitted) {
      return {
        ...answer,
        outcome: 'ADMITTED',
        admission: { scanId: admitted.id, people: admitted.people },
      };
    }

    // Offline, nobody at this door could have known, so staff are shown it after sync.
    await this.record(this.prisma, ticket, where, 'ALREADY_ADMITTED', where.isOffline);

    return {
      ...answer,
      outcome: 'ALREADY_ADMITTED',
      firstAdmission: toAdmission((await this.scans.firstAdmission(ticket.id)) ?? undefined),
    };
  }

  /**
   * Inserting is the check, so two devices at once can't both let someone in, however many each
   * counted (decision 930). The admission it wrote, or null when another got there first.
   */
  private async admit(
    ticket: DoorTicket,
    context: ScanContext,
  ): Promise<{ id: string; people: number } | null> {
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

      return scan ? { id: scan.id, people: scan.people } : null;
    });
  }

  private record(
    transaction: Pick<Prisma.TransactionClient, 'scan'>,
    ticket: DoorTicket,
    context: ScanContext,
    result: ScanOutcome,
    isConflict = false,
  ) {
    const { occurrenceId, gateId, method, clientId, deviceId, isOffline, scannedAt, people } =
      context;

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
          people: people ?? 1,
        },
      ],
      // The unique index decides a race between two doors, and `client_id` a repeat.
      skipDuplicates: true,
    });
  }
}
