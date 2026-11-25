import type { Place, Places } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

/**
 * Nepal's places (decision 1107): reference data, read through `PrismaService`, since it belongs to
 * no organisation and no function. Written only by the migration that made the tables.
 */
@Injectable()
export class PlacesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async all(): Promise<Places> {
    const [provinces, districts, levels] = await Promise.all([
      this.prisma.province.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.district.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.localLevel.findMany({
        orderBy: { id: 'asc' },
        include: { _count: { select: { wards: true } } },
      }),
    ]);

    return {
      provinces,
      districts,
      localLevels: levels.map(({ _count, ...level }) => ({ ...level, wards: _count.wards })),
    };
  }

  /** Whether the place is on the list: the local level, and the ward when one is named. */
  async exists({ localLevelId, ward }: Place): Promise<boolean> {
    return ward === null
      ? (await this.prisma.localLevel.count({ where: { id: localLevelId } })) === 1
      : (await this.prisma.ward.count({ where: { localLevelId, number: ward } })) === 1;
  }
}
