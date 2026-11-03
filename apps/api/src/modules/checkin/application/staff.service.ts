import { Injectable } from '@nestjs/common';
import type { AssignStaff, EventStaffList } from '@ticketpulse/contracts';
import { z } from 'zod';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { EventsService } from '../../events/index.js';
import { EventStaffRepository } from '../../organizations/index.js';
import { GateNotFoundError, NotDoorStaffError } from '../domain/checkin-errors.js';
import { GatesRepository } from '../infrastructure/gates.repository.js';

/** Doc 03: door staff only see events someone has put them on, at the gates chosen for them. */
@Injectable()
export class StaffService {
  constructor(
    private readonly staff: EventStaffRepository,
    private readonly gates: GatesRepository,
    private readonly events: EventsService,
    private readonly tenant: TenantContext,
  ) {}

  async list(eventId: string): Promise<EventStaffList> {
    await this.events.find(eventId);

    const organizationId = this.tenant.organizationId;
    const [rows, doorStaff] = await Promise.all([
      this.staff.list(organizationId, eventId),
      this.staff.doorStaff(organizationId),
    ]);

    return {
      items: rows.map(({ userId, user, gateIds, assignedByName, createdAt }) => ({
        userId,
        name: user.name,
        email: user.email,
        gateIds,
        assignedByName,
        assignedAt: createdAt.toISOString(),
      })),
      candidates: doorStaff.map(({ userId, user }) => ({ userId, ...user })),
    };
  }

  async assign(eventId: string, userId: string, { gateIds }: AssignStaff): Promise<EventStaffList> {
    const event = await this.events.find(eventId);
    const organizationId = this.tenant.organizationId;

    if (
      !z.uuid().safeParse(userId).success ||
      !(await this.staff.isDoorStaff(organizationId, userId))
    ) {
      throw new NotDoorStaffError();
    }

    const open = await this.gates.list(eventId);

    if (!gateIds.every((id) => open.some((gate) => gate.id === id))) {
      throw new GateNotFoundError();
    }

    await this.staff.assign(organizationId, event, userId, [...new Set(gateIds)]);

    return this.list(eventId);
  }

  async remove(eventId: string, userId: string): Promise<EventStaffList> {
    const event = await this.events.find(eventId);

    if (z.uuid().safeParse(userId).success) {
      await this.staff.remove(this.tenant.organizationId, event, userId);
    }

    return this.list(eventId);
  }
}
