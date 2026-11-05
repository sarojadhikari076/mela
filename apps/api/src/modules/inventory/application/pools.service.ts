import { Injectable } from '@nestjs/common';
import type { PoolInput, PoolList, PoolView } from '@ticketpulse/contracts';
import { isUuid } from '@ticketpulse/contracts';

import { parseVersion } from '../../../core/http/if-match.js';
import type { TenantTransaction } from '../../../core/tenancy/tenant-prisma.service.js';
import { EventsService } from '../../events/index.js';
import { PoolNotFoundError, PoolNotInEventError } from '../domain/pool-errors.js';
import { PoolsRepository, type PoolStock } from '../infrastructure/pools.repository.js';

@Injectable()
export class PoolsService {
  constructor(
    private readonly pools: PoolsRepository,
    private readonly events: EventsService,
  ) {}

  async list(eventId: string): Promise<PoolList> {
    await this.events.find(eventId);

    return { items: await this.pools.list(eventId) };
  }

  async create(eventId: string, input: PoolInput): Promise<PoolView> {
    await this.events.find(eventId);

    return this.pools.create(eventId, input);
  }

  async update(
    eventId: string,
    poolId: string,
    ifMatch: string | undefined,
    input: PoolInput,
  ): Promise<PoolView> {
    await this.events.find(eventId);

    if (!isUuid(poolId)) {
      throw new PoolNotFoundError();
    }

    return this.pools.update(poolId, eventId, parseVersion(ifMatch), input);
  }

  /** Every pool in the event, for showing how much of something is left. */
  stock(eventId: string): Promise<PoolStock[]> {
    return this.pools.stock([eventId]);
  }

  stockForEvents(eventIds: string[]): Promise<PoolStock[]> {
    return this.pools.stock(eventIds);
  }

  /** A limit that belongs to one ticket or option, so organisers set it there, not as a pool. */
  createDedicated(
    transaction: TenantTransaction,
    eventId: string,
    input: PoolInput,
  ): Promise<string> {
    return this.pools.createDedicated(transaction, eventId, input);
  }

  copyInto(
    transaction: TenantTransaction,
    eventId: string,
    pools: readonly PoolStock[],
  ): Promise<Map<string, string>> {
    return this.pools.copyInto(transaction, eventId, pools);
  }

  updateDedicated(transaction: TenantTransaction, poolId: string, input: PoolInput): Promise<void> {
    return this.pools.updateDedicated(transaction, poolId, input);
  }

  /** Stops a limit being removed while something is sold or held against it. */
  assertUnused(transaction: TenantTransaction, poolId: string): Promise<void> {
    return this.pools.assertUnused(transaction, poolId);
  }

  /** How the catalog checks a ticket type only draws from its own event's pools. */
  async assertInEvent(eventId: string, poolIds: string[]): Promise<void> {
    if ((await this.pools.countInEvent(eventId, poolIds)) !== poolIds.length) {
      throw new PoolNotInEventError();
    }
  }
}
