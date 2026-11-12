import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

const SEARCH_LIMIT = 20;

/** One page of a manifest list: the rows after an id, and how many. Both left out means all. */
export type ManifestPage = { after?: string | undefined; take?: number | undefined };

export const LIVE_ADMISSION = { result: 'ADMITTED', voidedAt: null } as const;

const FIRST_ADMISSION = {
  where: LIVE_ADMISSION,
  orderBy: { scannedAt: 'asc' },
  take: 1,
  include: { gate: { select: { name: true } } },
} satisfies Prisma.IssuedTicket$scansArgs;

const WITH_DOOR_DETAILS = {
  order: { select: { code: true, firstName: true, lastName: true } },
  item: { select: { choiceNames: true, ticketTypeId: true } },
  event: { select: { name: true } },
  scans: FIRST_ADMISSION,
} satisfies Prisma.IssuedTicketInclude;

const insensitive = (word: string) => ({ contains: word, mode: 'insensitive' as const });

/** Always through the tenant client, so a ticket from another organisation can't be seen. */
@Injectable()
export class ScansRepository {
  constructor(private readonly prisma: TenantPrismaService) {}

  findTicket(id: string) {
    return this.prisma.client.issuedTicket.findFirst({
      where: { id },
      include: WITH_DOOR_DETAILS,
    });
  }

  /** Door staff aren't limited to their events here, so a ticket for another event is named. */
  findTicketAnywhere(database: Prisma.TransactionClient, organizationId: string, id: string) {
    return database.issuedTicket.findFirst({
      where: { id, organizationId },
      include: WITH_DOOR_DETAILS,
    });
  }

  /** A batch's tickets in one read, for a sync that would otherwise read each one alone. */
  findTickets(ids: readonly string[]) {
    return this.prisma.client.issuedTicket.findMany({
      where: { id: { in: [...ids] } },
      include: WITH_DOOR_DETAILS,
    });
  }

  findByClientId(clientId: string) {
    return this.prisma.client.scan.findFirst({
      where: { clientId },
      include: { gate: { select: { name: true } } },
    });
  }

  /** The scans a device has already sent, which a sync answers as it did the first time. */
  findByClientIds(clientIds: readonly string[]) {
    return this.prisma.client.scan.findMany({
      where: { clientId: { in: [...clientIds] } },
      select: { clientId: true, ticketId: true, result: true },
    });
  }

  /** Which of these were recorded as conflicts, for the phone to list under Check these. */
  async conflictsAmong(clientIds: readonly string[]): Promise<Set<string>> {
    const rows = await this.prisma.client.scan.findMany({
      where: { clientId: { in: [...clientIds] }, isConflict: true },
      select: { clientId: true },
    });

    return new Set(rows.flatMap(({ clientId }) => clientId ?? []));
  }

  /** The admission a scan lost to, read after losing, since it may be a moment old. */
  firstAdmission(ticketId: string) {
    return this.prisma.client.scan.findFirst({
      where: { ticketId, ...LIVE_ADMISSION },
      orderBy: { scannedAt: 'asc' },
      include: { gate: { select: { name: true } } },
    });
  }

  firstOccurrence(eventId: string) {
    return this.prisma.client.occurrence.findFirst({
      where: { eventId },
      orderBy: { startsAt: 'asc' },
    });
  }

  search(eventId: string, q: string) {
    const words = q.split(/\s+/).filter(Boolean);

    return this.prisma.client.issuedTicket.findMany({
      where: {
        eventId,
        AND: words.map((word) => ({
          OR: [
            { manualCode: insensitive(word) },
            { attendeeName: insensitive(word) },
            { attendeeEmail: insensitive(word) },
            {
              order: {
                OR: [
                  { code: insensitive(word) },
                  { firstName: insensitive(word) },
                  { lastName: insensitive(word) },
                  { email: insensitive(word) },
                ],
              },
            },
          ],
        })),
      },
      include: WITH_DOOR_DETAILS,
      orderBy: { id: 'asc' },
      take: SEARCH_LIMIT,
    });
  }

  /** Everything, or only what changed since a cursor. Changes include a ticket going void. */
  manifestTickets(eventId: string, since: Date | undefined, page: ManifestPage = {}) {
    return this.prisma.client.issuedTicket.findMany({
      where: {
        eventId,
        ...(since && { updatedAt: { gt: since } }),
        ...(page.after && { id: { gt: page.after } }),
      },
      select: {
        id: true,
        name: true,
        manualCode: true,
        status: true,
        attendeeName: true,
        order: { select: { code: true, firstName: true, lastName: true } },
        item: { select: { choiceNames: true, ticketTypeId: true } },
      },
      orderBy: { id: 'asc' },
      ...(page.take !== undefined && { take: page.take }),
    });
  }

  /** Undone ones too, so a scanner learns to let that ticket in again. */
  manifestAdmissions(eventId: string, since: Date | undefined, page: ManifestPage = {}) {
    return this.prisma.client.scan.findMany({
      where: {
        eventId,
        result: 'ADMITTED',
        ...(since && { updatedAt: { gt: since } }),
        ...(page.after && { id: { gt: page.after } }),
      },
      select: {
        id: true,
        ticketId: true,
        scannedAt: true,
        actorName: true,
        gateId: true,
        voidedAt: true,
      },
      orderBy: { id: 'asc' },
      ...(page.take !== undefined && { take: page.take }),
    });
  }

  /**
   * Grouped in the database. Prisma's `distinct` reads every matching row and reduces them in
   * the client, and every phone at the door asks this on every poll.
   */
  async keyIds(eventId: string): Promise<string[]> {
    const rows = await this.prisma.client.issuedTicket.groupBy({
      by: ['keyId'],
      where: { eventId },
    });

    return rows.map(({ keyId }) => keyId);
  }

  async stats(eventId: string) {
    const [admitted, total, byGate, conflicts] = await Promise.all([
      this.prisma.client.scan.count({ where: { eventId, ...LIVE_ADMISSION } }),
      this.prisma.client.issuedTicket.count({ where: { eventId, status: 'VALID' } }),
      this.prisma.client.scan.groupBy({
        by: ['gateId'],
        where: { eventId, ...LIVE_ADMISSION },
        _count: { _all: true },
      }),
      this.prisma.client.scan.count({ where: { eventId, isConflict: true } }),
    ]);

    return { admitted, total, conflicts, byGate };
  }
}
