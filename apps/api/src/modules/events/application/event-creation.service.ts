import type { EventInput, EventView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { OrganizationsService } from '../../organizations/index.js';

import { EventsService } from './events.service.js';

/**
 * Making an event, in its organisation's own currency (decision 433), which the event then keeps
 * (decision 430). Apart from `EventsService` because only a request makes one: the worker loads
 * `EventsService` through `EventsWorkerModule`, which has nothing that reads an organisation.
 */
@Injectable()
export class EventCreation {
  constructor(
    private readonly events: EventsService,
    private readonly organizations: OrganizationsService,
  ) {}

  async create(input: EventInput): Promise<EventView> {
    const { currency } = await this.organizations.current();

    return this.events.create(input, currency);
  }
}
