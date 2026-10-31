import { Injectable } from '@nestjs/common';
import type { PoolInput, PoolList, PoolView } from '@ticketpulse/contracts';
import { z } from 'zod';

import { parseVersion } from '../../../core/http/if-match.js';
import { EventsService } from '../../events/index.js';
import { PoolNotFoundError, PoolNotInEventError } from '../domain/pool-errors.js';
import { PoolsRepository } from '../infrastructure/pools.repository.js';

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

    if (!z.uuid().safeParse(poolId).success) {
      throw new PoolNotFoundError();
    }

    return this.pools.update(poolId, eventId, parseVersion(ifMatch), input);
  }

  /** How the catalog checks a ticket type only draws from its own event's pools. */
  async assertInEvent(eventId: string, poolIds: string[]): Promise<void> {
    if ((await this.pools.countInEvent(eventId, poolIds)) !== poolIds.length) {
      throw new PoolNotInEventError();
    }
  }
}
