import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import type { ReadinessFacts } from '../domain/readiness.js';

type SignIn = { twoFactorEnabled: boolean; accounts: unknown[] } | null;

/** No password means Google or Apple checked who it is, which counts as two steps (UX-5). */
const hasTwoStep = (user: SignIn) =>
  user !== null && (user.twoFactorEnabled || user.accounts.length === 0);

/** What the read finds; the service adds the member's role and Mela's switches. */
export type ReadinessRead = Omit<ReadinessFacts, 'role' | 'features' | 'offers' | 'currency'>;

/**
 * One read across the tables a first sale touches, for the readiness card (decision 765). A read
 * model, as the platform console's is (decision 271): it changes nothing, so it reads each owning
 * module's table directly rather than asking nine services in turn. Every query is scoped to the
 * organisation.
 */
@Injectable()
export class ReadinessReadModel {
  constructor(private readonly prisma: PrismaService) {}

  async read(organizationId: string, userId: string): Promise<ReadinessRead> {
    const where = { organizationId };
    const [
      draft,
      events,
      tickets,
      published,
      stripe,
      verification,
      halls,
      prices,
      terms,
      profile,
      members,
      user,
      orders,
      bookings,
      member,
    ] = await Promise.all([
      this.prisma.event.findFirst({
        where: { ...where, status: 'DRAFT' },
        orderBy: { id: 'desc' },
        select: { slug: true },
      }),
      this.prisma.event.count({ where }),
      this.prisma.ticketType.count({ where: { ...where, status: { not: 'ARCHIVED' } } }),
      this.prisma.event.count({ where: { ...where, status: { in: ['PUBLISHED', 'ARCHIVED'] } } }),
      this.prisma.paymentAccount.count({
        where: { ...where, chargesEnabled: true, disconnectedAt: null },
      }),
      this.prisma.organizerVerification.count({ where: { ...where, status: 'APPROVED' } }),
      this.prisma.hall.count({ where: { ...where, archivedAt: null } }),
      this.prisma.menuPackage.count({ where: { ...where, archivedAt: null } }),
      this.prisma.bookingTerms.count({ where }),
      this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { about: true },
      }),
      this.prisma.member.count({ where }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          twoFactorEnabled: true,
          accounts: { where: { providerId: 'credential' }, select: { id: true } },
        },
      }),
      this.prisma.order.count({ where, take: 1 }),
      this.prisma.booking.count({ where, take: 1 }),
      this.prisma.member.findUnique({
        where: { organizationId_userId: { organizationId, userId } },
        select: { getStartedHiddenAt: true },
      }),
    ]);

    return {
      draftSlug: draft?.slug ?? null,
      hasEvent: events > 0,
      hasTicket: tickets > 0,
      hasPublished: published > 0,
      hasStripe: stripe > 0,
      isIdentityApproved: verification > 0,
      hasHalls: halls > 0,
      hasPrices: prices > 0,
      hasTerms: terms > 0,
      hasProfile: profile !== null && profile.about !== '',
      hasTeam: members > 1,
      hasTwoStep: hasTwoStep(user),
      hasBusiness: orders + bookings > 0,
      hiddenAt: member === null ? null : member.getStartedHiddenAt,
    };
  }

  /** Hides the card for this member, or shows it again. */
  async setHidden(organizationId: string, userId: string, hiddenAt: Date | null): Promise<void> {
    // Many, so staff viewing as the organiser, who aren't members, change nothing.
    await this.prisma.member.updateMany({
      where: { organizationId, userId },
      data: { getStartedHiddenAt: hiddenAt },
    });
  }
}
