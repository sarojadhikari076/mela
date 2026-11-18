import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

type Blocker = { id: string; name: string };

/**
 * What stops a person deleting their account (decision 767): an organisation they alone own with
 * something still owed to someone, so it can't be left with nobody to answer for it. A read model,
 * like readiness: it only counts, so it reads each owning module's table directly.
 */
@Injectable()
export class AccountDeletionReadModel {
  constructor(private readonly prisma: PrismaService) {}

  async blockers(userId: string, now: Date): Promise<Blocker[]> {
    const owned = await this.prisma.member.findMany({
      where: { userId, role: 'owner' },
      select: { organizationId: true, organization: { select: { name: true } } },
    });
    const checked = await Promise.all(
      owned.map(async ({ organizationId, organization }) =>
        (await this.isOnlyOwner(organizationId)) && (await this.hasBusiness(organizationId, now))
          ? { id: organizationId, name: organization.name }
          : null,
      ),
    );

    return checked.filter((blocker) => blocker !== null);
  }

  private async isOnlyOwner(organizationId: string): Promise<boolean> {
    return (await this.prisma.member.count({ where: { organizationId, role: 'owner' } })) === 1;
  }

  /** An event on sale or still to happen, a booking ahead, or money on its way out. */
  private async hasBusiness(organizationId: string, now: Date): Promise<boolean> {
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const [events, bookings, payouts] = await Promise.all([
      this.prisma.event.count({
        where: {
          organizationId,
          status: 'PUBLISHED',
          occurrences: { some: { endsAt: { gt: now } } },
        },
      }),
      this.prisma.booking.count({
        where: { organizationId, status: { in: ['HELD', 'CONFIRMED'] }, date: { gte: today } },
      }),
      this.prisma.payout.count({
        where: { organizationId, status: { in: ['REQUESTED', 'APPROVED', 'SENT'] } },
      }),
    ]);

    return events + bookings + payouts > 0;
  }
}
