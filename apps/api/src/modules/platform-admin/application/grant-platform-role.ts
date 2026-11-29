import type { PlatformRole } from '@mela/contracts';
import type { PrismaClient } from '@mela/db';

import { SYSTEM_ACTOR } from '#core/audit/audit-log.js';

import { ROLE_LABELS } from '../domain/platform-roles.js';

export type GrantResult =
  | { status: 'GRANTED' | 'UNCHANGED'; before: PlatformRole | null }
  | { status: 'NO_ACCOUNT' | 'DISABLED' };

type GrantPlatformRoleArgs = { email: string; role: PlatformRole; operator: string };

/**
 * How Mela gets its first platform admin, which the console can't make because only an
 * admin may grant roles. Whoever can run this already reaches the database, so it adds no power,
 * only checks and a platform log entry naming who ran it. The person must already have signed up;
 * they sign in by a code and pass the authenticator app, or with Google or Apple (ADR 0015).
 */
export async function grantPlatformRole(
  prisma: PrismaClient,
  { email, role, operator }: GrantPlatformRoleArgs,
): Promise<GrantResult> {
  return prisma.$transaction(async (transaction) => {
    const user = await transaction.user.findFirst({
      where: { email: { equals: email.trim(), mode: 'insensitive' } },
      select: { id: true, name: true, email: true, platformRole: true, disabledAt: true },
    });

    if (!user) {
      return { status: 'NO_ACCOUNT' };
    }

    if (user.disabledAt) {
      return { status: 'DISABLED' };
    }

    if (user.platformRole === role) {
      return { status: 'UNCHANGED', before: role };
    }

    await transaction.user.update({ where: { id: user.id }, data: { platformRole: role } });
    await transaction.platformAuditEntry.create({
      data: {
        action: 'USER_PLATFORM_ROLE_CHANGED',
        actorId: SYSTEM_ACTOR.id,
        actorName: 'Command line',
        actorEmail: operator,
        targetType: 'USER',
        targetId: user.id,
        targetLabel: `${user.name} (${user.email})`,
        details: { from: ROLE_LABELS[user.platformRole ?? 'NONE'], to: ROLE_LABELS[role] },
      },
    });

    return { status: 'GRANTED', before: user.platformRole };
  });
}
