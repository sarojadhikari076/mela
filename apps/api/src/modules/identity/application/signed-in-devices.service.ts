import { isUuid, type SignedInDevice } from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';

import { PrismaService } from '#core/database/prisma.service.js';

import { describeDevice } from '../domain/device.js';
import { CurrentSessionError, SessionNotFoundError } from '../domain/identity-errors.js';

type DevicesArgs = { userId: string; currentToken: string };
type RevokeArgs = DevicesArgs & { sessionId: string; headers: Headers };

/**
 * Where a person is signed in, and ending one of those sessions (decision 843).
 *
 * The list is read here, by user, rather than through Better Auth's `listSessions`: that route
 * returns every session's token to the browser, and refuses anyone whose session is a day old.
 * Ending one still goes through Better Auth's own `revokeSession`, with the token found here, so
 * its own check that the session is the caller's runs as well as this one.
 */
@Injectable()
export class SignedInDevices {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  async list({ userId, currentToken }: DevicesArgs): Promise<SignedInDevice[]> {
    const sessions = await this.prisma.session.findMany({
      where: { userId, expiresAt: { gt: new Date() } },
      select: { id: true, token: true, userAgent: true, createdAt: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    });

    return sessions.map(({ id, token, userAgent, createdAt, updatedAt }) => ({
      id,
      ...describeDevice(userAgent),
      signedInAt: createdAt.toISOString(),
      lastActiveAt: updatedAt.toISOString(),
      isCurrent: token === currentToken,
    }));
  }

  async revoke({ userId, currentToken, sessionId, headers }: RevokeArgs): Promise<void> {
    const session = isUuid(sessionId)
      ? await this.prisma.session.findFirst({
          where: { id: sessionId, userId },
          select: { token: true },
        })
      : null;

    if (!session) {
      throw new SessionNotFoundError();
    }

    if (session.token === currentToken) {
      throw new CurrentSessionError();
    }

    await this.auth.api.revokeSession({ body: { token: session.token }, headers });
  }
}
