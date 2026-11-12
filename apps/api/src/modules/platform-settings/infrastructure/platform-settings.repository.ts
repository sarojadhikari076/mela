import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

export type StoredSetting = {
  key: string;
  value: Prisma.JsonValue;
  updatedByName: string;
  updatedAt: Date;
};

type Actor = { id: string; name: string };

/** The settings staff have changed. A key with no row has its default. */
@Injectable()
export class PlatformSettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  all(): Promise<StoredSetting[]> {
    return this.prisma.platformSetting.findMany({
      select: { key: true, value: true, updatedByName: true, updatedAt: true },
    });
  }

  /** Locks the row, so two staff changing one setting at once each see the other's change. */
  async findForUpdate(
    transaction: Prisma.TransactionClient,
    key: string,
  ): Promise<Prisma.JsonValue | null> {
    const rows = await transaction.$queryRaw<{ value: Prisma.JsonValue }[]>`
      SELECT "value" FROM "platform_setting" WHERE "key" = ${key} FOR UPDATE`;

    return rows[0]?.value ?? null;
  }

  async save(
    transaction: Prisma.TransactionClient,
    key: string,
    value: Prisma.InputJsonValue,
    actor: Actor,
    now: Date,
  ): Promise<void> {
    const data = { value, updatedById: actor.id, updatedByName: actor.name, updatedAt: now };

    await transaction.platformSetting.upsert({
      where: { key },
      create: { key, ...data },
      update: data,
    });
  }
}
