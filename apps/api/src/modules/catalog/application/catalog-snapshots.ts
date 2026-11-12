import type { FeeSchedule } from '@mela/pricing';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';

import { PoolsService, type PoolStock } from '../../inventory/index.js';
import { OrganizationPolicies } from '../../platform-settings/index.js';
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
  /** The organisation's fee in each currency now: an override, the platform's or the default. */
  feeSchedules: ReadonlyMap<string, FeeSchedule>;
};

/** An event's fee schedule. An event in a currency with none is a bug, so it throws. */
export function feeScheduleIn({ feeSchedules }: CatalogSnapshot, currency: string): FeeSchedule {
  const schedule = feeSchedules.get(currency);

  if (!schedule) {
    throw new RangeError(`No fee schedule for "${currency}"`);
  }

  return schedule;
}

/**
 * Reads a snapshot once, for a request to hand to each part that needs one, so a page reads each
 * row once. `query-budgets.test.ts` holds the counts. Decision 420.
 */
@Injectable()
export class CatalogSnapshots {
  constructor(
    private readonly ticketTypes: TicketTypesRepository,
    private readonly optionGroups: OptionGroupsRepository,
    private readonly pools: PoolsService,
    private readonly policies: OrganizationPolicies,
    private readonly tenant: TenantContext,
  ) {}

  async of(eventId: string): Promise<CatalogSnapshot> {
    // The fees are cached across requests, so a warm read costs no statement (decision 495).
    const [records, poolStock, optionGroups, fees] = await Promise.all([
      this.ticketTypes.list(eventId),
      this.pools.stock(eventId),
      this.optionGroups.list(eventId),
      this.policies.effectiveFees(this.tenant.organizationId),
    ]);

    return {
      records,
      stock: new Map(poolStock.map((pool) => [pool.id, pool])),
      optionGroups,
      feeSchedules: new Map(
        fees.map(({ currency, percentBp, fixedMinor, capMinor }) => [
          currency,
          { percentBp, fixedMinor, capMinor },
        ]),
      ),
    };
  }
}
