import { Injectable } from '@nestjs/common';
import type { AssignStaff, EventStaffList } from '@ticketpulse/contracts';
import { isUuid } from '@ticketpulse/contracts';

import { AuditLog } from '#core/audit/audit-log.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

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
/** Only what an audit entry needs to name the event the assignment is on. */
type AssignedEvent = { id: string; name: string };

@Injectable()
export class StaffService {
  constructor(
    private readonly staff: EventStaffRepository,
    private readonly gates: GatesRepository,
    private readonly events: EventsService,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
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
    const role = isUuid(userId) ? await this.staff.scopedRoleOf(organizationId, userId) : null;

    if (!role) {
      throw new NotDoorStaffError();
    }

    if (role === 'event_manager') {
      if (!MANAGER_ASSIGNERS.has(this.tenant.member.role)) {
        throw new ManagerAssignmentRefusedError();
      }

      // Managers run the whole event, so gates don't apply to them.
      await this.assignWithEntry(organizationId, event, userId, []);

      return this.list(eventId);
    }

    const open = await this.gates.list(eventId);

    if (!gateIds.every((id) => open.some((gate) => gate.id === id))) {
      throw new GateNotFoundError();
    }

    await this.assignWithEntry(organizationId, event, userId, [...new Set(gateIds)]);

    return this.list(eventId);
  }

  /** The assignment and its audit entry, in one transaction, as doc 09 requires. */
  private async assignWithEntry(
    organizationId: string,
    event: AssignedEvent,
    userId: string,
    gateIds: readonly string[],
  ): Promise<void> {
    await this.staff.inTransaction(async (transaction) => {
      const email = await this.staff.assign(transaction, {
        organizationId,
        eventId: event.id,
        userId,
        gateIds,
        assignedByName: this.audit.actorName,
      });

      await this.audit.record(transaction, {
        organizationId,
        action: 'EVENT_STAFF_ASSIGNED',
        targetId: event.id,
        targetLabel: event.name,
        after: { person: email, gates: String(gateIds.length) },
      });
    });
  }

  async remove(eventId: string, userId: string): Promise<EventStaffList> {
    const event = await this.events.find(eventId);

    const organizationId = this.tenant.organizationId;

    if (isUuid(userId)) {
      if (
        (await this.staff.scopedRoleOf(organizationId, userId)) === 'event_manager' &&
        !MANAGER_ASSIGNERS.has(this.tenant.member.role)
      ) {
        throw new ManagerAssignmentRefusedError();
      }

      await this.staff.inTransaction(async (transaction) => {
        const email = await this.staff.remove(transaction, organizationId, event.id, userId);

        if (email !== null) {
          await this.audit.record(transaction, {
            organizationId,
            action: 'EVENT_STAFF_REMOVED',
            targetId: event.id,
            targetLabel: event.name,
            before: { person: email },
          });
        }
      });
    }

    return this.list(eventId);
  }
}
