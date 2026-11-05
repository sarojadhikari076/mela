import { Injectable } from '@nestjs/common';
import { EVENT_SCOPED_ROLES, type EventScopedRole } from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { PrismaService } from '../../../core/database/prisma.service.js';

const WITH_USER = {
  user: { select: { name: true, email: true } },
} satisfies Prisma.EventStaffInclude;

export type EventStaffRecord = Prisma.EventStaffGetPayload<{ include: typeof WITH_USER }>;

type EventStaffRow = {
  organizationId: string;
  eventId: string;
  userId: string;
  assignedByName: string;
  gateIds: string[];
};

type EventStaffCreateArgs = { data: EventStaffRow };

type AssignEventCreatorArgs = {
  eventStaff: { create: (args: EventStaffCreateArgs) => PromiseLike<unknown> };
};

/**
 * Gives the person who creates an event its first assignment, inside the creating transaction, so
 * an event manager never makes an event they can't see. Doc 14, decision 282.
 */
export async function assignEventCreator(
  transaction: AssignEventCreatorArgs,
  assignment: Omit<EventStaffRow, 'gateIds'>,
): Promise<void> {
  await transaction.eventStaff.create({ data: { ...assignment, gateIds: [] } });
}

type RemoveArgs = { id: string; name: string };

type AssignArgs = { id: string; name: string };

/**
 * Who works which event: event managers and door staff, with door staff's gates. Read by the
 * policy guard on every request from either role.
 */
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

  /** Only these roles need an assignment. Everyone else already sees every event. */
  async assignable(organizationId: string) {
    const members = await this.prisma.member.findMany({
      where: { organizationId, role: { in: [...EVENT_SCOPED_ROLES] } },
      select: { userId: true, role: true, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    });

    return members.map(({ role, ...member }) => ({ ...member, role: role as EventScopedRole }));
  }

  /** Their role if it's one that's assigned to events, and null for anyone else. */
  async scopedRoleOf(organizationId: string, userId: string): Promise<EventScopedRole | null> {
    const member = await this.prisma.member.findFirst({
      where: { organizationId, userId, role: { in: [...EVENT_SCOPED_ROLES] } },
      select: { role: true },
    });

    return (member?.role as EventScopedRole | undefined) ?? null;
  }

  async assign(
    organizationId: string,
    event: AssignArgs,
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

  async remove(organizationId: string, event: RemoveArgs, userId: string): Promise<void> {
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
