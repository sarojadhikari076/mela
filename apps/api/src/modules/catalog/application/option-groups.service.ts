import type {
  OptionGroupInput,
  OptionGroupList,
  OptionGroupView,
  TicketStock,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { assertEventCurrency } from '#core/errors/currency-mismatch-error.js';
import { parseVersion } from '#core/http/if-match.js';

import { EventsService } from '../../events/index.js';
import { PoolsService, type PoolStock } from '../../inventory/index.js';
import { OptionGroupNotFoundError } from '../domain/option-group-errors.js';
import {
  OptionGroupsRepository,
  type OptionGroupRecord,
} from '../infrastructure/option-groups.repository.js';

import type { CatalogSnapshot } from './catalog-snapshots.js';
import { requireUuid } from './require-uuid.js';

function stockOfChoice(
  poolId: string | null,
  stock: ReadonlyMap<string, PoolStock>,
): TicketStock | null {
  const pool = poolId === null ? undefined : stock.get(poolId);

  if (!pool) {
    return null;
  }

  const { capacity, sold, held, available } = pool;

  return { capacity, sold, held, available };
}

/** Every group's view from one snapshot, for a caller that already holds one. */
export function optionGroupViews({ optionGroups, stock }: CatalogSnapshot): OptionGroupView[] {
  return optionGroups.map((record) => toView(record, stock));
}

function toView(record: OptionGroupRecord, stock: ReadonlyMap<string, PoolStock>): OptionGroupView {
  const { id, name, description, type, scope, isRequired, isSensitive, ticketTypeIds } = record;

  return {
    id,
    name,
    description,
    type,
    scope,
    isRequired,
    isSensitive,
    ticketTypeIds,
    version: record.version,
    choices: record.choices.map((choice) => ({
      id: choice.id,
      name: choice.name,
      priceChange: { amountMinor: choice.priceChangeMinor, currency: choice.currency },
      stock: stockOfChoice(choice.poolId, stock),
    })),
  };
}

@Injectable()
export class OptionGroupsService {
  constructor(
    private readonly optionGroups: OptionGroupsRepository,
    private readonly events: EventsService,
    private readonly pools: PoolsService,
  ) {}

  private async view(record: OptionGroupRecord): Promise<OptionGroupView> {
    const stock = await this.pools.stock(record.eventId);

    return toView(record, new Map(stock.map((pool) => [pool.id, pool])));
  }

  async list(eventId: string): Promise<OptionGroupList> {
    await this.events.find(eventId);

    const [records, poolStock] = await Promise.all([
      this.optionGroups.list(eventId),
      this.pools.stock(eventId),
    ]);
    const stock = new Map(poolStock.map((pool) => [pool.id, pool]));

    return { items: records.map((record) => toView(record, stock)) };
  }

  async create(eventId: string, input: OptionGroupInput): Promise<OptionGroupView> {
    const event = await this.events.find(eventId);

    assertEventCurrency(
      event,
      input.choices.map(({ currency }) => currency),
    );

    return this.view(await this.optionGroups.create(eventId, input));
  }

  async update(
    eventId: string,
    groupId: string,
    ifMatch: string | undefined,
    input: OptionGroupInput,
  ): Promise<OptionGroupView> {
    const event = await this.events.find(eventId);

    assertEventCurrency(
      event,
      input.choices.map(({ currency }) => currency),
    );
    requireUuid(groupId, () => new OptionGroupNotFoundError());

    return this.view(
      await this.optionGroups.update(groupId, eventId, parseVersion(ifMatch), input),
    );
  }

  async remove(eventId: string, groupId: string): Promise<void> {
    await this.events.find(eventId);

    requireUuid(groupId, () => new OptionGroupNotFoundError());
    await this.optionGroups.remove(groupId, eventId);
  }
}
