import type { Announcement, PlatformAnnouncement } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { isForeignKeyViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';

const ANNOUNCEMENT = {
  id: true,
  titleEn: true,
  bodyEn: true,
  titleNe: true,
  bodyNe: true,
  severity: true,
  endsAt: true,
} as const;

const MAX_SHOWN = 5;
const MAX_LISTED = 100;

export type NewAnnouncement = Omit<Prisma.PlatformAnnouncementUncheckedCreateInput, 'id'>;

type Audience = { organizationId: string; currency: string };

type AnnouncementRow = Prisma.PlatformAnnouncementGetPayload<{
  include: { _count: { select: { dismissals: true } } };
}>;

/** Notices from Mela and who has put each away (decision 500). Writes take the caller's transaction. */
@Injectable()
export class AnnouncementsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The notices showing now to this organisation that this person hasn't put away, newest first. */
  async showing(
    { organizationId, currency }: Audience,
    userId: string,
    now: Date,
  ): Promise<Announcement[]> {
    const rows = await this.prisma.platformAnnouncement.findMany({
      where: {
        startsAt: { lte: now },
        endsAt: { gt: now },
        dismissals: { none: { userId } },
        OR: [
          { audience: 'EVERYONE' },
          { audience: 'CURRENCY', currency },
          { audience: 'ORGANIZATIONS', organizationIds: { has: organizationId } },
        ],
      },
      select: ANNOUNCEMENT,
      orderBy: { startsAt: 'desc' },
      take: MAX_SHOWN,
    });

    return rows.map(({ endsAt, ...row }) => ({ ...row, endsAt: endsAt.toISOString() }));
  }

  /** The organisation's currency, which a notice to one currency is matched on. */
  async currencyOf(organizationId: string): Promise<string | null> {
    const row = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { currency: true },
    });

    return row?.currency ?? null;
  }

  /** False for a notice that doesn't exist, which the foreign key tells apart in one statement. */
  async dismiss(announcementId: string, userId: string): Promise<boolean> {
    try {
      await this.prisma.announcementDismissal.createMany({
        data: [{ announcementId, userId }],
        skipDuplicates: true,
      });

      return true;
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        return false;
      }

      throw error;
    }
  }

  async list(): Promise<AnnouncementRow[]> {
    return this.prisma.platformAnnouncement.findMany({
      include: { _count: { select: { dismissals: true } } },
      orderBy: { startsAt: 'desc' },
      take: MAX_LISTED,
    });
  }

  async create(transaction: Prisma.TransactionClient, data: NewAnnouncement): Promise<string> {
    return (await transaction.platformAnnouncement.create({ data, select: { id: true } })).id;
  }

  /** Ends one early, or withdraws one not yet shown, by moving its end to now. */
  async end(
    transaction: Prisma.TransactionClient,
    id: string,
    now: Date,
  ): Promise<{ titleEn: string } | null> {
    const row = await transaction.platformAnnouncement.findUnique({
      where: { id },
      select: { titleEn: true, startsAt: true, endsAt: true },
    });

    if (!row || row.endsAt <= now) {
      return null;
    }

    // A notice not yet shown is withdrawn: its window closes on the moment it was, so it reads as
    // ended and never shows. The platform log keeps the times it was meant to have.
    const data =
      row.startsAt >= now
        ? { startsAt: new Date(now.getTime() - 1), endsAt: now }
        : { endsAt: now };

    await transaction.platformAnnouncement.update({ where: { id }, data });

    return { titleEn: row.titleEn };
  }
}

export function toPlatformAnnouncement(
  { _count, startsAt, endsAt, createdAt, currency, ...row }: AnnouncementRow,
  state: PlatformAnnouncement['state'],
): PlatformAnnouncement {
  return {
    ...row,
    currency: currency as PlatformAnnouncement['currency'],
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    createdAt: createdAt.toISOString(),
    state,
    dismissals: _count.dismissals,
  };
}
