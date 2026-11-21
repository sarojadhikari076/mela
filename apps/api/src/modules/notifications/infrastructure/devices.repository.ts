import { languageOf, type Language, type NativeApp, type RegisterDevice } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

const APPS = { business: 'BUSINESS', mobile: 'MOBILE' } as const;
const PLATFORMS = { ios: 'IOS', android: 'ANDROID' } as const;

/** Where one push goes: a token, whose account it is for, and the language to write it in. */
export type PushAddress = { userId: string; pushToken: string; language: Language };

/** Which signed-in session registers a phone, and for whom. */
export type DeviceOwner = { userId: string; sessionId: string };

/**
 * The phones each person takes pushes on. The table is the notifications module's; a row goes
 * with its session, so signing out anywhere stops the pushes to that phone without a call here.
 */
@Injectable()
export class DevicesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One row a session. Registering again updates it, and a row the same person left on the same
   * phone under an older session goes, so a sign-in that never signed out can't push twice.
   */
  register({ userId, sessionId }: DeviceOwner, device: RegisterDevice, now: Date) {
    const fields = {
      app: APPS[device.app],
      platform: PLATFORMS[device.platform],
      pushToken: device.pushToken,
      language: device.language,
      lastSeenAt: now,
    };

    return this.prisma.$transaction(async (transaction) => {
      await transaction.device.deleteMany({
        where: { userId, pushToken: device.pushToken, sessionId: { not: sessionId } },
      });

      return transaction.device.upsert({
        where: { sessionId },
        create: { sessionId, userId, ...fields },
        update: fields,
        select: { id: true },
      });
    });
  }

  /** Every phone these people take this app's pushes on, while the session that registered it lasts. */
  async addressesFor(userIds: string[], app: NativeApp, now: Date): Promise<PushAddress[]> {
    if (userIds.length === 0) {
      return [];
    }

    const rows = await this.prisma.device.findMany({
      where: { userId: { in: userIds }, app: APPS[app], session: { expiresAt: { gt: now } } },
      select: { userId: true, pushToken: true, language: true },
    });

    return rows.map((row) => ({ ...row, language: languageOf(row.language) }));
  }

  /** Tokens Expo says no longer reach a phone, for every account that holds them. */
  async forget(pushTokens: string[]): Promise<void> {
    if (pushTokens.length > 0) {
      await this.prisma.device.deleteMany({ where: { pushToken: { in: pushTokens } } });
    }
  }
}
