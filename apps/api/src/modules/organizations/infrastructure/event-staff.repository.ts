import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { PrismaService } from '../../../core/database/prisma.service.js';

const DOOR_STAFF = 'door_staff';

const WITH_USER = {
  user: { select: { name: true, email: true } },
} satisfies Prisma.EventStaffInclude;

export type EventStaffRecord = Prisma.EventStaffGetPayload<{ include: typeof WITH_USER }>;

/** Who works which event's doors. Read by the policy guard on every door staff request. */
@Injectable()
export class EventStaffRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
  ) {}

  async eventIdsFor(organizationId: string, userId: string): Promise<string[]> {
    const rows = await this.prisma.eventStaff.findMany({
      where: { organizationId, userId },
      select: { eventId: true },
    });

    return rows.map(({ eventId }) => eventId);
  }

  /** Null if they're not assigned, and empty for any gate. */
  async gatesFor(organizationId: string, eventId: string, userId: string) {
    const row = await this.prisma.eventStaff.findFirst({
      where: { organizationId, eventId, userId },
      select: { gateIds: true },
    });

    return row?.gateIds ?? null;
  }

  list(organizationId: string, eventId: string): Promise<EventStaffRecord[]> {
    return this.prisma.eventStaff.findMany({
      where: { organizationId, eventId },
      include: WITH_USER,
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Only door staff need an assignment. Everyone else already sees every event. */
  doorStaff(organizationId: string) {
    return this.prisma.member.findMany({
      where: { organizationId, role: DOOR_STAFF },
      select: { userId: true, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async isDoorStaff(organizationId: string, userId: string): Promise<boolean> {
    return (
      (await this.prisma.member.count({ where: { organizationId, userId, role: DOOR_STAFF } })) > 0
    );
  }

  async assign(
    organizationId: string,
    event: { id: string; name: string },
    userId: string,
    gateIds: readonly string[],
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const data = { gateIds: [...gateIds], assignedByName: this.audit.actorName };
      const { email } = await transaction.user.findUniqueOrThrow({ where: { id: userId } });

      await transaction.eventStaff.upsert({
        where: { eventId_userId: { eventId: event.id, userId } },
        create: { organizationId, eventId: event.id, userId, ...data },
        update: data,
      });
      await this.audit.record(transaction, {
        organizationId,
        action: 'EVENT_STAFF_ASSIGNED',
        targetId: event.id,
        targetLabel: event.name,
        after: { person: email, gates: String(gateIds.length) },
      });
    });
  }

  async remove(
    organizationId: string,
    event: { id: string; name: string },
    userId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const row = await transaction.eventStaff.findFirst({
        where: { organizationId, eventId: event.id, userId },
        include: WITH_USER,
      });

      if (!row) {
        return;
      }

      await transaction.eventStaff.delete({ where: { id: row.id } });
      await this.audit.record(transaction, {
        organizationId,
        action: 'EVENT_STAFF_REMOVED',
        targetId: event.id,
        targetLabel: event.name,
        before: { person: row.user.email },
      });
    });
  }

  /** When a gate closes, nobody stays assigned to it. Anyone left with none can use any gate. */
  async dropGate(organizationId: string, eventId: string, gateId: string): Promise<void> {
    const rows = await this.prisma.eventStaff.findMany({
      where: { organizationId, eventId, gateIds: { has: gateId } },
    });

    for (const { id, gateIds } of rows) {
      await this.prisma.eventStaff.update({
        where: { id },
        data: { gateIds: gateIds.filter((kept) => kept !== gateId) },
      });
    }
  }
}
