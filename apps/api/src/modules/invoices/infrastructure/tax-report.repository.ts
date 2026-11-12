import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import type { AdmissionGroup } from '../domain/entertainment-tax.js';

type PaidBetween = { gte?: Date; lt?: Date } | undefined;

/** What the entertainment-tax report reads (decision 469). Reads only. */
@Injectable()
export class TaxReportRepository {
  constructor(private readonly prisma: PrismaService) {}

  async currencyOf(organizationId: string): Promise<string> {
    const { currency } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { currency: true },
    });

    return currency.trim();
  }

  /**
   * Admission tickets kept on paid orders, by event and VAT rate: sold, less those given back,
   * each at its price after its share of the line's discount. Add-ons, parking and merchandise
   * aren't admissions, and a cancelled or wholly refunded order kept none.
   */
  async admissions(
    organizationId: string,
    currency: string,
    paidAt: PaidBetween,
  ): Promise<AdmissionGroup[]> {
    const rows = await this.prisma.$queryRaw<
      {
        eventId: string;
        eventName: string;
        startsAt: Date;
        vatRateBp: number;
        tickets: number;
        grossMinor: bigint;
      }[]
    >`
      SELECT e.id AS "eventId", e.name AS "eventName",
        (SELECT min(oc.starts_at) FROM occurrence oc WHERE oc.event_id = e.id) AS "startsAt",
        oi.vat_rate_bp AS "vatRateBp",
        sum(oi.quantity - oi.refunded_quantity)::int AS tickets,
        sum(oi.unit_price_minor * (oi.quantity - oi.refunded_quantity)
          - (oi.discount_minor * (oi.quantity - oi.refunded_quantity)) / oi.quantity)::bigint
          AS "grossMinor"
      FROM order_item oi
      JOIN "order" o ON o.id = oi.order_id
      JOIN event e ON e.id = o.event_id
      WHERE o.organization_id = ${organizationId}::uuid
        AND o.currency = ${currency}
        AND o.status IN ('PAID', 'PARTIALLY_REFUNDED')
        AND oi.item_type = 'ADMISSION'
        AND oi.quantity > oi.refunded_quantity
        AND (${paidAt?.gte ?? null}::timestamptz IS NULL OR o.paid_at >= ${paidAt?.gte ?? null})
        AND (${paidAt?.lt ?? null}::timestamptz IS NULL OR o.paid_at < ${paidAt?.lt ?? null})
      GROUP BY e.id, e.name, oi.vat_rate_bp
    `;

    return rows.map(({ grossMinor, ...row }) => ({ ...row, grossMinor: Number(grossMinor) }));
  }
}
