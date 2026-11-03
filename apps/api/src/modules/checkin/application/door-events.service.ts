import { Injectable } from '@nestjs/common';
import type { DoorEventList } from '@ticketpulse/contracts';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import { EventsService } from '../../events/index.js';
import { EventStaffRepository } from '../../organizations/index.js';
import { usableGates } from '../domain/gate-rules.js';
import { GatesRepository } from '../infrastructure/gates.repository.js';

/** Long enough for a late finish and the clear-up after. */
const STILL_OPEN_MS = 24 * 60 * 60 * 1000;
const MAX_EVENTS = 100;

/** What the door app offers: live events, limited for door staff by the tenant client. */
@Injectable()
export class DoorEventsService {
  constructor(
    private readonly events: EventsService,
    private readonly gates: GatesRepository,
    private readonly staff: EventStaffRepository,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  /** For door staff, null for anyone else, who may use any gate. */
  async assignedGates(eventId: string): Promise<readonly string[] | null> {
    const { userId, role } = this.tenant.member;

    return role === 'door_staff'
      ? ((await this.staff.gatesFor(this.tenant.organizationId, eventId, userId)) ?? [])
      : null;
  }

  async list(): Promise<DoorEventList> {
    const since = this.clock.now().getTime() - STILL_OPEN_MS;
    const live = (await this.events.listPublished(MAX_EVENTS))
      .filter(({ endsAt }) => Date.parse(endsAt) > since)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

    return {
      items: await Promise.all(
        live.map(async (event) => {
          const open = await this.gates.list(event.id);

          return {
            id: event.id,
            name: event.name,
            startsAt: new Date(event.startsAt).toISOString(),
            endsAt: new Date(event.endsAt).toISOString(),
            timezone: event.timezone,
            venueName: event.venueName,
            city: event.city,
            gates: usableGates(open, await this.assignedGates(event.id)).map(({ id, name }) => ({
              id,
              name,
            })),
          };
        }),
      ),
    };
  }
}
