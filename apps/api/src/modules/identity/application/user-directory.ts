import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../core/database/prisma.service.js';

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
}
