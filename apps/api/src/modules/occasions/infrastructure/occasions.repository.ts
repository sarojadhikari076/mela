import {
  MAX_PLANNING_OCCASIONS,
  type CeremonyValues,
  type CreateOccasionValues,
  type PlanTaskKey,
  type UpdateOccasion,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { retryOnUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import {
  OccasionPrismaService,
  type OccasionTransaction,
} from '#core/occasion-scope/occasion-prisma.service.js';
import { writeOutboxEventIn } from '#core/outbox/outbox.js';

import { OCCASION_CHANGED_TOPIC } from '../application/occasion-facts.js';
import type { TemplatedCeremony } from '../domain/ceremony-dates.js';
import { OccasionLimitError } from '../domain/occasion-errors.js';

import { dateOf, type CeremonyRow, type MemberAccess, type OccasionRow } from './occasion-rows.js';
import { OPEN_TO_FAMILY } from './open-to-family.js';

export type StartedOccasion = { occasion: OccasionRow; ceremonies: CeremonyRow[] };
export type CreatedOccasion = StartedOccasion & { hostId: string };
export type ReachedOccasion = { occasion: OccasionRow; member: MemberAccess };

/** Whether a palace's booking stands behind the function (decision 1112): a count, never the booking. */
const BOOKED = { _count: { select: { bookings: true } } } as const;

/** A 64-bit code is taken already about never; three draws is past any chance of it. */
const INVITE_CODE_ATTEMPTS = 3;

const byPosition = { orderBy: [{ position: 'asc' as const }, { createdAt: 'asc' as const }] };

/**
 * A family's functions (ADR 0013). Starting one, and listing a number's, cross functions, so they
 * go through `PrismaService`, as `FamilyReach` reads bookings across venues; everything about one
 * function goes through the occasion client, scoped to the function `OccasionGuard` entered.
 */
@Injectable()
export class OccasionsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly occasions: OccasionPrismaService,
    private readonly context: OccasionContext,
  ) {}

  /**
   * The function, its ceremonies and its host in one transaction, under a lock on the host's
   * number so two starts at once can't both pass the cap.
   */
  async start(
    phone: string,
    input: CreateOccasionValues,
    ceremonies: readonly TemplatedCeremony[],
    tasks: readonly { key: PlanTaskKey; daysBefore: number }[],
  ): Promise<CreatedOccasion> {
    return this.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`occasion-start:${phone}`}))`;

      const planning = await transaction.occasionMember.count({
        where: { phone, role: 'HOST', removedAt: null, occasion: { status: 'PLANNING' } },
      });

      if (planning >= MAX_PLANNING_OCCASIONS) {
        throw new OccasionLimitError();
      }

      const occasion = await transaction.occasion.create({
        data: {
          kind: input.kind,
          title: input.title,
          date: dateOf(input.date),
          setting: input.setting,
          localLevelId: input.place?.localLevelId ?? null,
          ward: input.place?.ward ?? null,
          guestEstimate: input.guestEstimate,
          budgetMinor: input.budgetMinor === null ? null : BigInt(input.budgetMinor),
          members: { create: { role: 'HOST', phone } },
          ceremonies: {
            create: ceremonies.map(({ kind, date, position }) => ({
              kind,
              date: dateOf(date),
              position,
            })),
          },
          tasks: {
            create: tasks.map(({ key, daysBefore }, position) => ({ key, daysBefore, position })),
          },
        },
        include: { ceremonies: byPosition, members: { select: { id: true } } },
      });
      const { ceremonies: rows, members, ...row } = occasion;

      return { occasion: row, ceremonies: rows, hostId: members[0]?.id ?? '' };
    });
  }

  /** Every function one of the mobiles is a live member of and may open, with who it is on each. */
  async reachedBy(phones: readonly string[]): Promise<ReachedOccasion[]> {
    const live = { phone: { in: [...phones] }, removedAt: null };
    const rows = await this.prisma.occasion.findMany({
      where: { members: { some: live }, ...OPEN_TO_FAMILY },
      // The host first, for an account that is host and co-host by two of its mobiles.
      include: { members: { where: live, orderBy: { role: 'asc' }, take: 1 }, ...BOOKED },
    });

    return rows.flatMap(({ members: [member], _count, ...occasion }) =>
      member ? [{ occasion: { ...occasion, venueBooked: _count.bookings > 0 }, member }] : [],
    );
  }

  /** The function in context, and its ceremonies in order. */
  async current(): Promise<StartedOccasion> {
    const { ceremonies, _count, ...occasion } =
      await this.occasions.client.occasion.findUniqueOrThrow({
        where: { id: this.context.occasionId },
        include: { ceremonies: byPosition, ...BOOKED },
      });

    return { occasion: { ...occasion, venueBooked: _count.bookings > 0 }, ceremonies };
  }

  /**
   * The public invitation's code (ADR 0015): the one the function has, or one made now, once. Two
   * asking at the same moment both answer with the one written first; a code another function
   * holds already is drawn again.
   */
  async inviteCode(draw: () => string): Promise<string> {
    const held = async () =>
      (
        await this.occasions.client.occasion.findUniqueOrThrow({
          where: { id: this.context.occasionId },
          select: { inviteCode: true },
        })
      ).inviteCode;
    const code = await held();

    if (code !== null) {
      return code;
    }

    await retryOnUniqueViolation(INVITE_CODE_ATTEMPTS, () =>
      this.occasions.client.occasion.updateMany({
        where: { inviteCode: null },
        data: { inviteCode: draw() },
      }),
    );

    const made = await held();

    if (made === null) {
      throw new Error('The function’s invitation code was not written');
    }

    return made;
  }

  /** Changes the function, and moves its ceremonies with its day, together. */
  async update(change: UpdateOccasion, moved: readonly { id: string; date: string }[]) {
    const { place, budgetMinor, date, ...rest } = change;

    await this.occasions.client.$transaction(async (transaction) => {
      await transaction.occasion.update({
        where: { id: this.context.occasionId },
        data: {
          ...rest,
          ...(date === undefined ? {} : { date: dateOf(date) }),
          ...(place === undefined
            ? {}
            : { localLevelId: place?.localLevelId ?? null, ward: place?.ward ?? null }),
          ...(budgetMinor === undefined
            ? {}
            : { budgetMinor: budgetMinor === null ? null : BigInt(budgetMinor) }),
        },
      });

      for (const { id, date: day } of moved) {
        await transaction.ceremony.update({ where: { id }, data: { date: dateOf(day) } });
      }

      await this.changed(transaction);
    });
  }

  async cancel(now: Date): Promise<void> {
    await this.occasions.client.$transaction(async (transaction) => {
      await transaction.occasion.update({
        where: { id: this.context.occasionId },
        data: { status: 'CANCELLED', cancelledAt: now },
      });
      await this.changed(transaction);
    });
  }

  /** Tells `hosts` the function changed, in the change's own transaction (decision 1121). */
  private changed(transaction: OccasionTransaction): Promise<void> {
    return writeOutboxEventIn(transaction, OCCASION_CHANGED_TOPIC, {
      occasionId: this.context.occasionId,
    });
  }

  async addCeremony(values: CeremonyValues): Promise<CeremonyRow> {
    const last = await this.occasions.client.ceremony.aggregate({ _max: { position: true } });

    return this.occasions.client.ceremony.create({
      data: {
        occasionId: this.context.occasionId,
        ...this.ceremonyData(values),
        position: (last._max.position ?? -1) + 1,
      },
    });
  }

  ceremonyCount(): Promise<number> {
    return this.occasions.client.ceremony.count();
  }

  findCeremony(id: string): Promise<CeremonyRow | null> {
    return this.occasions.client.ceremony.findFirst({ where: { id } });
  }

  changeCeremony(id: string, values: CeremonyValues): Promise<CeremonyRow> {
    return this.occasions.client.ceremony.update({
      where: { id },
      data: this.ceremonyData(values),
    });
  }

  async removeCeremony(id: string): Promise<void> {
    await this.occasions.client.ceremony.deleteMany({ where: { id } });
  }

  private ceremonyData(values: CeremonyValues) {
    return { ...values, date: dateOf(values.date) };
  }
}
