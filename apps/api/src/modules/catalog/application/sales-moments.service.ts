import { Injectable } from '@nestjs/common';

import { PoolsService } from '../../inventory/index.js';
import { OrdersRepository } from '../../orders/index.js';

/** A ticket an order took the last place of. */
export type SoldOutTicket = {
  ticketName: string;
  /** The pool it ran out of, at the size it was: raised and sold out again is a new moment. */
  poolKey: string;
};

/** What a paid order meant for its event's sales, for the organiser's pushes (decision 1016). */
export type SalesMoment = {
  organizationId: string;
  eventId: string;
  eventName: string;
  /** The event's first sale: the earliest paid order that wasn't a guest's. */
  isFirstSale: boolean;
  soldOut: SoldOutTicket[];
};

/**
 * Reads, once an order is paid, whether it was its event's first sale and which of its tickets it
 * sold out (decision 1016), each from the module that owns it. A guest's place given away is
 * neither: the team added it themselves.
 */
@Injectable()
export class SalesMoments {
  constructor(
    private readonly orders: OrdersRepository,
    private readonly pools: PoolsService,
  ) {}

  async of(orderId: string): Promise<SalesMoment | null> {
    const sale = await this.orders.saleOf(orderId);

    if (!sale) {
      return null;
    }

    const full = new Map(
      (
        await this.pools.full(sale.eventId, [
          ...new Set(sale.items.flatMap(({ poolIds }) => poolIds)),
        ])
      ).map(({ id, capacity }) => [id, `${id}:${String(capacity)}`]),
    );
    const soldOut = new Map<string, SoldOutTicket>();

    for (const { ticketTypeId, nameSnapshot, poolIds } of sale.items) {
      const poolKey = poolIds.map((id) => full.get(id)).find((key) => key !== undefined);

      if (poolKey && !soldOut.has(ticketTypeId)) {
        soldOut.set(ticketTypeId, { ticketName: nameSnapshot, poolKey });
      }
    }

    return {
      organizationId: sale.organizationId,
      eventId: sale.eventId,
      eventName: sale.event.name,
      isFirstSale: sale.isFirstSale,
      soldOut: [...soldOut.values()],
    };
  }
}
