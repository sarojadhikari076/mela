import { Injectable } from '@nestjs/common';
import type { PlatformRole } from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { writeOutboxEvent } from '../../../core/outbox/outbox.js';
import { TWO_FACTOR_CHANGED_TOPIC } from '../infrastructure/account-outbox.js';

export type AccountTarget = { name: string; email: string };

/**
 * What TicketPulse staff can do to someone's account. Each takes the caller's transaction, so the
 * platform log is written with the change, and returns null if there's no such person.
 */
@Injectable()
export class AccountControls {
  /** Signs them out everywhere, and Better Auth refuses their next sign-in. Decision 273. */
  async disable(
    transaction: Prisma.TransactionClient,
    userId: string,
    reason: string,
  ): Promise<(AccountTarget & { sessions: number }) | null> {
    const user = await find(transaction, userId);

    if (!user) {
      return null;
    }

    await transaction.user.update({
      where: { id: userId },
      data: { disabledAt: new Date(), disabledReason: reason },
    });
    const { count } = await transaction.session.deleteMany({ where: { userId } });

    return { ...user, sessions: count };
  }

  async enable(transaction: Prisma.TransactionClient, userId: string) {
    const user = await find(transaction, userId);

    if (user) {
      await transaction.user.update({
        where: { id: userId },
        data: { disabledAt: null, disabledReason: null },
      });
    }

    return user;
  }

  async revokeSessions(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<(AccountTarget & { sessions: number }) | null> {
    const user = await find(transaction, userId);

    if (!user) {
      return null;
    }

    const { count } = await transaction.session.deleteMany({ where: { userId } });

    return { ...user, sessions: count };
  }

  /**
   * For someone who lost their phone and backup codes, once support has checked who they are. They
   * are signed out, and emailed that 2FA is off, so a reset they didn't ask for doesn't go unseen.
   */
  async resetTwoFactor(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<(AccountTarget & { wasEnabled: boolean }) | null> {
    const user = await transaction.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, twoFactorEnabled: true },
    });

    if (!user) {
      return null;
    }

    await transaction.twoFactor.deleteMany({ where: { userId } });
    await transaction.user.update({ where: { id: userId }, data: { twoFactorEnabled: false } });
    await transaction.session.deleteMany({ where: { userId } });

    if (user.twoFactorEnabled) {
      await writeOutboxEvent(transaction, TWO_FACTOR_CHANGED_TOPIC, {
        userId,
        isEnabled: false,
        at: new Date().toISOString(),
      });
    }

    return { name: user.name, email: user.email, wasEnabled: user.twoFactorEnabled };
  }

  async setPlatformRole(
    transaction: Prisma.TransactionClient,
    userId: string,
    role: PlatformRole | null,
  ): Promise<(AccountTarget & { before: PlatformRole | null }) | null> {
    const user = await transaction.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, platformRole: true },
    });

    if (!user) {
      return null;
    }

    await transaction.user.update({ where: { id: userId }, data: { platformRole: role } });

    return { name: user.name, email: user.email, before: user.platformRole };
  }
}

function find(transaction: Prisma.TransactionClient, id: string): Promise<AccountTarget | null> {
  return transaction.user.findUnique({ where: { id }, select: { name: true, email: true } });
}
