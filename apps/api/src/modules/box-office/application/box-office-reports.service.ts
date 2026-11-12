import { rolesWith, type BoxOfficeReport, type SellerTakings } from '@mela/contracts';
import { inCurrency } from '@mela/pricing';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';

import { EventsService } from '../../events/index.js';
import { BoxOfficeOrdersRepository } from '../infrastructure/box-office-orders.repository.js';

/** Whoever may set places aside may read every seller's takings; anyone else, their own. */
const READS_EVERY_SELLER: ReadonlySet<string> = new Set(rolesWith('read', 'Allocation'));

/**
 * What each seller took at an event, by how it was paid: what they should hand over, and Mela's
 * fee on it that the organiser owes until a payout settles it (decision 456).
 */
@Injectable()
export class BoxOfficeReports {
  constructor(
    private readonly events: EventsService,
    private readonly orders: BoxOfficeOrdersRepository,
    private readonly tenant: TenantContext,
  ) {}

  async forEvent(eventId: string): Promise<BoxOfficeReport> {
    const event = await this.events.find(eventId);
    const { userId, role } = this.tenant.member;
    const money = inCurrency(event.currency);
    const rows = await this.orders.takings({
      organizationId: this.tenant.organizationId,
      eventId: event.id,
      currency: event.currency,
      soldById: READS_EVERY_SELLER.has(role) ? null : userId,
    });
    const sellers = new Map<string, SellerTakings>();

    for (const row of rows) {
      const key = row.soldById ?? '';
      const seller = sellers.get(key) ?? {
        userId: key,
        name: row.name ?? '',
        orders: 0,
        tickets: 0,
        cash: money(0),
        qr: money(0),
        card: money(0),
        total: money(0),
        feeOwed: money(0),
      };
      const paid = row.doorPayment === 'CASH' ? 'cash' : row.doorPayment === 'QR' ? 'qr' : 'card';

      sellers.set(key, {
        ...seller,
        orders: seller.orders + row.orders,
        tickets: seller.tickets + row.tickets,
        [paid]: money(seller[paid].amountMinor + row.totalMinor),
        total: money(seller.total.amountMinor + row.totalMinor),
        feeOwed: money(seller.feeOwed.amountMinor + row.feeOwedMinor),
      });
    }

    const all = [...sellers.values()];

    return {
      sellers: all,
      total: money(all.reduce((sum, { total }) => sum + total.amountMinor, 0)),
      feeOwed: money(all.reduce((sum, { feeOwed }) => sum + feeOwed.amountMinor, 0)),
    };
  }
}
