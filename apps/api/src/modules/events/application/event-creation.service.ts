import type { EventInput, EventView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';

import { EventPlacement } from '../../discovery/index.js';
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
    private readonly placement: EventPlacement,
    private readonly tenant: TenantContext,
  ) {}

  async create(input: EventInput): Promise<EventView> {
    const [{ currency }, placement] = await Promise.all([
      this.organizations.current(),
      this.placement.resolve(input),
    ]);

    return this.events.create(input, currency, {
      placement,
      writeLineup: (transaction, eventId) =>
        this.placement.writeLineup(transaction, eventId, this.tenant.organizationId, placement),
    });
  }
}
