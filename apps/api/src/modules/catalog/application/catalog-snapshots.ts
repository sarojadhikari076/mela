import { Injectable } from '@nestjs/common';

import { PoolsService, type PoolStock } from '../../inventory/index.js';
import {
  OptionGroupsRepository,
  type OptionGroupRecord,
} from '../infrastructure/option-groups.repository.js';
import type { TicketTypeRecord } from '../infrastructure/ticket-type-rows.js';
import { TicketTypesRepository } from '../infrastructure/ticket-types.repository.js';

/**
 * Everything an event's ticket views, prices and baskets are built from. A sales state depends on
 * the other tickets and a ticket's stock on its options, so each of those reads all of it.
 */
export type CatalogSnapshot = {
  records: TicketTypeRecord[];
  stock: ReadonlyMap<string, PoolStock>;
  optionGroups: OptionGroupRecord[];
};

/**
 * Reads a snapshot once, for a request to hand to each part that needs one. Each part reading its
 * own made a buyer's ticket list 27 round trips and starting a checkout 43, the same rows each time.
 */
@Injectable()
export class CatalogSnapshots {
  constructor(
    private readonly ticketTypes: TicketTypesRepository,
    private readonly optionGroups: OptionGroupsRepository,
    private readonly pools: PoolsService,
  ) {}

  async of(eventId: string): Promise<CatalogSnapshot> {
    const [records, poolStock, optionGroups] = await Promise.all([
      this.ticketTypes.list(eventId),
      this.pools.stock(eventId),
      this.optionGroups.list(eventId),
    ]);

    return { records, stock: new Map(poolStock.map((pool) => [pool.id, pool])), optionGroups };
  }
}
