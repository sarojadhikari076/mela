import { EVENT_SCOPED_ROLES, type EventScopedRole } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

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

/** Who is being put on which event's door, with which gates, and by whom. */
type AssignStaffArgs = {
  organizationId: string;
  eventId: string;
  userId: string;
  gateIds: readonly string[];
  assignedByName: string;
};

type DropGateArgs = { organizationId: string; eventId: string; gateId: string };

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

/**
 * Who works which event: event managers and door staff, with door staff's gates. Read by the
 * policy guard on every request from either role.
 */
@Injectable()
export class EventStaffRepository {
  constructor(private readonly prisma: PrismaService) {}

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

  /**
   * The transaction an assignment and its audit entry share, because the entry has to be written
   * with the change (doc 09). `StaffService` owns both halves.
   */
  inTransaction<Result>(work: (transaction: Prisma.TransactionClient) => Promise<Result>) {
    return this.prisma.$transaction(work);
  }

  /**
   * Returns the person's email, for the audit entry the caller writes beside this.
   * `assignedByName` is a column on the row, so it is passed in like the rest of the data, as
   * `assignEventCreator` already does.
   */
  async assign(
    transaction: Prisma.TransactionClient,
    { organizationId, eventId, userId, gateIds, assignedByName }: AssignStaffArgs,
  ): Promise<string> {
    const data = { gateIds: [...gateIds], assignedByName };
    const { email } = await transaction.user.findUniqueOrThrow({ where: { id: userId } });

    await transaction.eventStaff.upsert({
      where: { eventId_userId: { eventId, userId } },
      create: { organizationId, eventId, userId, ...data },
      update: data,
    });

    return email;
  }

  /** Null when they were not assigned, so the caller records nothing. */
  async remove(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    eventId: string,
    userId: string,
  ): Promise<string | null> {
    const row = await transaction.eventStaff.findFirst({
      where: { organizationId, eventId, userId },
      include: WITH_USER,
    });

    if (!row) {
      return null;
    }

    await transaction.eventStaff.delete({ where: { id: row.id } });

    return row.user.email;
  }

  /**
   * When a gate closes, nobody stays assigned to it. Anyone left with none can use any gate.
   *
   * One statement, in the transaction that archives the gate. Reading each row and writing its
   * list back would let two gates closed together each restore the other, and doing it after
   * the commit would leave staff tied to a closed gate if the process stopped in between.
   */
  async dropGate(
    transaction: Pick<Prisma.TransactionClient, '$executeRaw'>,
    { organizationId, eventId, gateId }: DropGateArgs,
  ): Promise<void> {
    await transaction.$executeRaw`
      UPDATE event_staff
      SET gate_ids = array_remove(gate_ids, ${gateId}::uuid)
      WHERE organization_id = ${organizationId}::uuid
        AND event_id = ${eventId}::uuid
        AND ${gateId}::uuid = ANY(gate_ids)
    `;
  }
}
