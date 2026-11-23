import type {
  AnyPushKind,
  NotificationKind,
  Preferences,
  UpdatePreferences,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import { emailsOffAfter, preferencesOf, pushesOffAfter } from '../domain/preferences.js';

const STORED = { startPage: true, emailsOff: true, pushesOff: true } as const;

/**
 * A person's own choices, apart from any organisation's (decisions 845 and 846), and how other
 * modules learn who has switched an email off, since only identity touches the table.
 */
@Injectable()
export class PersonalPreferences {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<Preferences> {
    return preferencesOf(
      await this.prisma.userPreference.findUnique({ where: { userId }, select: STORED }),
    );
  }

  /**
   * Each switch saves itself, so two can arrive together: the row is locked while one change is
   * worked out from what is stored, and neither undoes the other.
   */
  async update(
    userId: string,
    { startPage, emails, pushes }: UpdatePreferences,
  ): Promise<Preferences> {
    return this.prisma.$transaction(async (transaction) => {
      await transaction.userPreference.upsert({
        where: { userId },
        create: { userId },
        update: {},
      });
      await transaction.$executeRaw`
        SELECT 1 FROM user_preference WHERE user_id = ${userId}::uuid FOR UPDATE`;

      const stored = await transaction.userPreference.findUniqueOrThrow({
        where: { userId },
        select: STORED,
      });
      const saved = await transaction.userPreference.update({
        where: { userId },
        data: {
          ...(startPage !== undefined && { startPage }),
          ...(emails !== undefined && { emailsOff: emailsOffAfter(stored.emailsOff, emails) }),
          ...(pushes !== undefined && { pushesOff: pushesOffAfter(stored.pushesOff, pushes) }),
        },
        select: STORED,
      });

      return preferencesOf(saved);
    });
  }

  /** Of these people, the ones who switched this email off. */
  async switchedOff(userIds: readonly string[], kind: NotificationKind): Promise<Set<string>> {
    const rows = await this.prisma.userPreference.findMany({
      where: { userId: { in: [...userIds] }, emailsOff: { has: kind } },
      select: { userId: true },
    });

    return new Set(rows.map(({ userId }) => userId));
  }

  /** Of these people, the ones who switched this push off (decisions 1001 and 1050). */
  async pushSwitchedOff(userIds: readonly string[], kind: AnyPushKind): Promise<Set<string>> {
    const rows = await this.prisma.userPreference.findMany({
      where: { userId: { in: [...userIds] }, pushesOff: { has: kind } },
      select: { userId: true },
    });

    return new Set(rows.map(({ userId }) => userId));
  }
}
