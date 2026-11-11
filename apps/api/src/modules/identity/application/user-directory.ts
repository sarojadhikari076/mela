import { languageOf, type Language, type PlatformRole } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

export type UserSummary = { id: string; name: string; email: string };

/** How other modules read user details, since only this module touches the user table. */
@Injectable()
export class UserDirectory {
  constructor(private readonly prisma: PrismaService) {}

  async findByIds(ids: string[]): Promise<Map<string, UserSummary>> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, email: true },
    });

    return new Map(users.map((user) => [user.id, user]));
  }

  findByEmail(email: string): Promise<UserSummary | null> {
    return this.prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true },
    });
  }

  /** When they signed up, to tell a new account from a provider added to an old one. */
  async joinedAt(id: string): Promise<Date | null> {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { createdAt: true } });

    return user?.createdAt ?? null;
  }

  /** Whether they're Mela staff, and whether their account works at all. */
  async platformAccess(
    id: string,
  ): Promise<{ role: PlatformRole | null; isDisabled: boolean } | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { platformRole: true, disabledAt: true },
    });

    return user && { role: user.platformRole, isDisabled: user.disabledAt !== null };
  }

  /** The language they read the dashboard in (decision 442). */
  async language(id: string): Promise<Language> {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { language: true } });

    return languageOf(user?.language ?? '');
  }

  async setLanguage(id: string, language: Language): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { language } });
  }

  /** Better Auth keeps a password as an account whose provider is `credential`. */
  async hasPassword(userId: string): Promise<boolean> {
    const count = await this.prisma.account.count({
      where: { userId, providerId: 'credential', password: { not: null } },
    });

    return count > 0;
  }
}
