import { Injectable } from '@nestjs/common';
import type {
  OptionGroupInput,
  OptionGroupList,
  OptionGroupView,
  TicketStock,
} from '@ticketpulse/contracts';
import { z } from 'zod';

import { parseVersion } from '../../../core/http/if-match.js';
import { EventsService } from '../../events/index.js';
import { PoolsService, type PoolStock } from '../../inventory/index.js';
import { OptionGroupNotFoundError } from '../domain/option-group-errors.js';
import {
  OptionGroupsRepository,
  type OptionGroupRecord,
} from '../infrastructure/option-groups.repository.js';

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

function requireUuid(id: string): void {
  if (!z.uuid().safeParse(id).success) {
    throw new OptionGroupNotFoundError();
  }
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
    await this.events.find(eventId);

    return this.view(await this.optionGroups.create(eventId, input));
  }

  async update(
    eventId: string,
    groupId: string,
    ifMatch: string | undefined,
    input: OptionGroupInput,
  ): Promise<OptionGroupView> {
    await this.events.find(eventId);

    requireUuid(groupId);

    return this.view(
      await this.optionGroups.update(groupId, eventId, parseVersion(ifMatch), input),
    );
  }

  async remove(eventId: string, groupId: string): Promise<void> {
    await this.events.find(eventId);

    requireUuid(groupId);
    await this.optionGroups.remove(groupId, eventId);
  }
}
