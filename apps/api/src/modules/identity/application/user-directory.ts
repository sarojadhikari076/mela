import {
  languageOf,
  SOCIAL_PROVIDERS,
  type Language,
  type PlatformRole,
  type SocialProvider,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import type { SignInMethods } from '../domain/sign-in-methods.js';

/** Who someone is, and the language they read the dashboard in, which their emails come in. */
export type UserSummary = { id: string; name: string; email: string; language: Language };

const SUMMARY = { id: true, name: true, email: true, language: true } as const;

type UserRow = { id: string; name: string; email: string; language: string };

function summaryOf(user: UserRow): UserSummary {
  return { ...user, language: languageOf(user.language) };
}

/** How other modules read user details, since only this module touches the user table. */
/** What a person may change about their own account. */
type AccountChange = { name?: string; language?: Language };

@Injectable()
export class UserDirectory {
  constructor(private readonly prisma: PrismaService) {}

  async findByIds(ids: string[]): Promise<Map<string, UserSummary>> {
    const users = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: SUMMARY });

    return new Map(users.map((user) => [user.id, summaryOf(user)]));
  }

  async findByEmail(email: string): Promise<UserSummary | null> {
    const user = await this.prisma.user.findUnique({ where: { email }, select: SUMMARY });

    return user && summaryOf(user);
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

  /** Their own name and language, which are all of their account they change here. */
  async update(id: string, change: AccountChange): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: change });
  }

  /** Better Auth keeps a password as an account whose provider is `credential`. */
  async hasPassword(userId: string): Promise<boolean> {
    const count = await this.prisma.account.count({
      where: { userId, providerId: 'credential', password: { not: null } },
    });

    return count > 0;
  }

  /** Every way they sign in besides a code, and the address a password would sign in with. */
  async signInMethods(userId: string): Promise<SignInMethods | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
        accounts: {
          where: {
            OR: [
              { providerId: 'credential', password: { not: null } },
              { providerId: { in: [...SOCIAL_PROVIDERS] } },
            ],
          },
          select: { providerId: true },
        },
      },
    });

    if (!user) {
      return null;
    }

    const ids = user.accounts.map(({ providerId }) => providerId);

    return {
      email: user.email,
      password: ids.includes('credential'),
      providers: SOCIAL_PROVIDERS.filter((provider: SocialProvider) => ids.includes(provider)),
    };
  }
}
