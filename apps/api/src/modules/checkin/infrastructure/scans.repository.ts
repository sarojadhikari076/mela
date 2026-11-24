import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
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
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
  ) {}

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

  /** A scan this event already recorded under the device's id (decision 1065). */
  findByClientId(eventId: string, clientId: string) {
    return this.prisma.client.scan.findFirst({
      where: { eventId, clientId },
      include: { gate: { select: { name: true } } },
    });
  }

  /** The scans a device has already sent this event, which a sync answers as it did the first time. */
  findByClientIds(eventId: string, clientIds: readonly string[]) {
    return this.prisma.client.scan.findMany({
      where: { eventId, clientId: { in: [...clientIds] } },
      select: { id: true, clientId: true, ticketId: true, result: true, people: true },
    });
  }

  /** Which of these were recorded as conflicts, for the phone to list under Check these. */
  async conflictsAmong(eventId: string, clientIds: readonly string[]): Promise<Set<string>> {
    const rows = await this.prisma.client.scan.findMany({
      where: { eventId, clientId: { in: [...clientIds] }, isConflict: true },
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
        admits: true,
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
        people: true,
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
    const [admitted, people, total, byGate, conflicts] = await Promise.all([
      this.prisma.client.scan.count({ where: { eventId, ...LIVE_ADMISSION } }),
      this.prisma.client.scan.aggregate({
        where: { eventId, ...LIVE_ADMISSION },
        _sum: { people: true },
      }),
      // People, not tickets: a household's pass expects its N (decision 930), a ticket one.
      this.prisma.client.issuedTicket.aggregate({
        where: { eventId, status: 'VALID' },
        _sum: { admits: true },
      }),
      this.prisma.client.scan.groupBy({
        by: ['gateId'],
        where: { eventId, ...LIVE_ADMISSION },
        _count: { _all: true },
      }),
      this.prisma.client.scan.count({ where: { eventId, isConflict: true } }),
    ]);

    return {
      admitted,
      arrived: people._sum.people ?? 0,
      total: total._sum.admits ?? 0,
      conflicts,
      byGate,
    };
  }

  /**
   * Late arrivals of a household already in, added to its live admission in one conditional
   * statement, so two doors adding at once can't pass what the pass admits (decision 930). False
   * when there is no such admission or no room left on it.
   */
  async addPeople(eventId: string, scanId: string, people: number): Promise<boolean> {
    const { organizationId } = this.tenant;
    const updated = await this.prisma.client.$executeRaw`
      UPDATE scan SET people = scan.people + ${people}, updated_at = now()
      FROM ticket
      WHERE scan.id = ${scanId}::uuid
        AND scan.organization_id = ${organizationId}::uuid
        AND scan.event_id = ${eventId}::uuid
        AND scan.result = 'ADMITTED' AND scan.voided_at IS NULL
        AND ticket.id = scan.ticket_id
        AND scan.people + ${people} <= ticket.admits`;

    return updated > 0;
  }

  /**
   * People let in at an event, in this organisation alone but past the event scope an event
   * manager or door staff reads through: a count for the booking an event belongs to (P2c,
   * decision 933), and only a count.
   */
  async arrivedAt(eventId: string): Promise<number> {
    const { organizationId } = this.tenant;
    const [row] = await this.prisma.client.$queryRaw<{ arrived: bigint | null }[]>`
      SELECT sum(people) AS arrived FROM scan
      WHERE organization_id = ${organizationId}::uuid
        AND event_id = ${eventId}::uuid
        AND result = 'ADMITTED' AND voided_at IS NULL`;

    return Number(row?.arrived ?? 0);
  }

  /** A live admission at this event, for telling a full pass from a missing admission. */
  liveAdmission(eventId: string, scanId: string) {
    return this.prisma.client.scan.findFirst({
      where: { id: scanId, eventId, ...LIVE_ADMISSION },
      include: { ticket: { select: { admits: true } } },
    });
  }
}
