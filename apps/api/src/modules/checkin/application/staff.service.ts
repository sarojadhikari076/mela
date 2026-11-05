import { Injectable } from '@nestjs/common';
import type { AssignStaff, EventStaffList } from '@ticketpulse/contracts';
import { z } from 'zod';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { EventsService } from '../../events/index.js';
import { EventStaffRepository } from '../../organizations/index.js';
import {
  GateNotFoundError,
  ManagerAssignmentRefusedError,
  NotDoorStaffError,
} from '../domain/checkin-errors.js';
import { GatesRepository } from '../infrastructure/gates.repository.js';

/** Who chooses event managers: the roles that see every event anyway. */
const MANAGER_ASSIGNERS = new Set(['owner', 'admin']);

/**
 * Doc 03: event managers and door staff only see the events someone has put them on, and door
 * staff only the gates chosen for them.
 */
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
    const [rows, assignable] = await Promise.all([
      this.staff.list(organizationId, eventId),
      this.staff.assignable(organizationId),
    ]);
    const roles = new Map(assignable.map(({ userId, role }) => [userId, role]));

    return {
      // Someone whose role changed since is no longer scoped, so their row means nothing.
      items: rows.flatMap(({ userId, user, gateIds, assignedByName, createdAt }) => {
        const role = roles.get(userId);

        return role
          ? [
              {
                userId,
                name: user.name,
                email: user.email,
                role,
                gateIds,
                assignedByName,
                assignedAt: createdAt.toISOString(),
              },
            ]
          : [];
      }),
      candidates: assignable.map(({ userId, user, role }) => ({ userId, ...user, role })),
    };
  }

  async assign(eventId: string, userId: string, { gateIds }: AssignStaff): Promise<EventStaffList> {
    const event = await this.events.find(eventId);
    const organizationId = this.tenant.organizationId;
    const role = z.uuid().safeParse(userId).success
      ? await this.staff.scopedRoleOf(organizationId, userId)
      : null;

    if (!role) {
      throw new NotDoorStaffError();
    }

    if (role === 'event_manager') {
      if (!MANAGER_ASSIGNERS.has(this.tenant.member.role)) {
        throw new ManagerAssignmentRefusedError();
      }

      // Managers run the whole event, so gates don't apply to them.
      await this.staff.assign(organizationId, event, userId, []);

      return this.list(eventId);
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

    const organizationId = this.tenant.organizationId;

    if (z.uuid().safeParse(userId).success) {
      if (
        (await this.staff.scopedRoleOf(organizationId, userId)) === 'event_manager' &&
        !MANAGER_ASSIGNERS.has(this.tenant.member.role)
      ) {
        throw new ManagerAssignmentRefusedError();
      }

      await this.staff.remove(organizationId, event, userId);
    }

    return this.list(eventId);
  }
}
