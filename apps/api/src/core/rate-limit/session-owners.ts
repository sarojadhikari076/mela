import { Injectable } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';

/** Enough for every session signed in at once, and a few megabytes at most. */
const REMEMBERED = 10_000;

/**
 * Who a session belongs to, so a person's requests are counted together however many sessions
 * they open (decision 735). A token never changes hands, so what is learned stays true: an ended
 * session still counts as its person, and the guard after the throttler refuses it anyway. Kept in
 * memory, oldest out first, so a busy dashboard costs one read per session, not one per request.
 */
@Injectable()
export class SessionOwners {
  private readonly owners = new Map<string, string>();

  constructor(private readonly prisma: PrismaService) {}

  async ownerOf(token: string): Promise<string | null> {
    const known = this.owners.get(token);

    if (known !== undefined) {
      return known;
    }

    const session = await this.prisma.session.findUnique({
      where: { token },
      select: { userId: true },
    });

    if (!session) {
      return null;
    }

    if (this.owners.size >= REMEMBERED) {
      const [oldest] = this.owners.keys();

      if (oldest !== undefined) {
        this.owners.delete(oldest);
      }
    }

    this.owners.set(token, session.userId);

    return session.userId;
  }
}
