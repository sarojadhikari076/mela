import {
  languageOf,
  VENDOR_CATEGORIES,
  type ListPlatformVendorInterestQuery,
  type PlatformVendorInterest,
  type VendorInterestCounts,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { pageWindow } from '#core/http/pagination.js';

/** What the waitlist keeps of a vendor, keyed by the number Mela stores. */
type VendorInterest = Prisma.VendorInterestGetPayload<object>;

export type VendorInterestWrite = Omit<
  Prisma.VendorInterestUncheckedCreateInput,
  'id' | 'createdAt' | 'updatedAt'
>;

/** The waitlist (decision 1104): one row a number, written by the form and read by staff. */
@Injectable()
export class VendorInterestRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The same number sending again replaces what it said, keeping when it first asked. */
  async save(data: VendorInterestWrite): Promise<void> {
    const { phone, ...rest } = data;

    await this.prisma.vendorInterest.upsert({
      where: { phone },
      create: data,
      update: rest,
    });
  }

  /** Newest first, filtered by a service and a place. */
  async list(
    query: ListPlatformVendorInterestQuery,
  ): Promise<{ rows: VendorInterest[]; total: number }> {
    const where: Prisma.VendorInterestWhereInput = {
      ...(query.category ? { categories: { has: query.category } } : {}),
      ...(query.area ? { area: query.area } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.vendorInterest.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...pageWindow(query),
      }),
      this.prisma.vendorInterest.count({ where }),
    ]);

    return { rows, total };
  }

  /**
   * How many offer each service, everywhere and in the Valley: the density K0 measures and MK opens
   * on (decision 1090). Counted in SQL over the whole list, whatever page is shown.
   */
  async counts(): Promise<VendorInterestCounts> {
    const [total, rows] = await Promise.all([
      this.prisma.vendorInterest.count(),
      this.prisma.$queryRaw<{ category: string; total: bigint; in_valley: bigint }[]>`
        SELECT c.category::text AS category,
               count(*) AS total,
               count(*) FILTER (WHERE v.area <> 'ELSEWHERE') AS in_valley
          FROM vendor_interest v, unnest(v.categories) AS c(category)
         GROUP BY c.category`,
    ]);
    const byName = new Map(rows.map((row) => [row.category, row]));

    return {
      total,
      byCategory: VENDOR_CATEGORIES.map((category) => ({
        category,
        total: Number(byName.get(category)?.total ?? 0),
        inValley: Number(byName.get(category)?.in_valley ?? 0),
      })),
    };
  }
}

/** A row as staff read it. */
export function toPlatformVendorInterest(row: VendorInterest): PlatformVendorInterest {
  return {
    id: row.id,
    name: row.name,
    business: row.business,
    phone: row.phone,
    email: row.email,
    categories: row.categories,
    area: row.area,
    town: row.town,
    link: row.link,
    note: row.note,
    source: row.source,
    language: languageOf(row.language),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
