import { type GateInput, type GateList, type GateView, isUuid, MAX_GATES } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { TicketTypesService } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { EventStaffRepository } from '../../organizations/index.js';
import {
  GateLimitError,
  GateNameTakenError,
  GateNotFoundError,
  TicketNotForEventError,
} from '../domain/checkin-errors.js';
import { GatesRepository } from '../infrastructure/gates.repository.js';

type GateRow = Awaited<ReturnType<GatesRepository['list']>>[number];

export const toGateView = ({ id, name, ticketTypeIds, archivedAt }: GateRow): GateView => ({
  id,
  name,
  ticketTypeIds,
  isArchived: archivedAt !== null,
});

const sameName = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' }) === 0;

/** Gates belong to an event. Archived ones stay, because scans name them. */
@Injectable()
export class GatesService {
  constructor(
    private readonly gates: GatesRepository,
    private readonly events: EventsService,
    private readonly ticketTypes: TicketTypesService,
    private readonly staff: EventStaffRepository,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async list(eventId: string): Promise<GateList> {
    await this.events.find(eventId);

    return { items: (await this.gates.list(eventId)).map(toGateView) };
  }

  private async checked(eventId: string, { name, ticketTypeIds }: GateInput, exceptId?: string) {
    const [open, { items: tickets }] = await Promise.all([
      this.gates.list(eventId),
      this.ticketTypes.list(eventId),
    ]);

    if (open.some((gate) => gate.id !== exceptId && sameName(gate.name, name))) {
      throw new GateNameTakenError();
    }

    if (!ticketTypeIds.every((id) => tickets.some((ticket) => ticket.id === id))) {
      throw new TicketNotForEventError();
    }

    return { open, fields: { name, ticketTypeIds: [...new Set(ticketTypeIds)] } };
  }

  async create(eventId: string, input: GateInput): Promise<GateView> {
    const event = await this.events.find(eventId);
    const { open, fields } = await this.checked(eventId, input);

    if (open.length >= MAX_GATES) {
      throw new GateLimitError();
    }

    const gate = await this.gates.inTransaction(async (transaction) => {
      const created = await this.gates.create(transaction, eventId, fields, open.length);

      await this.audit.record(transaction, {
        organizationId: created.organizationId,
        action: 'GATE_CREATED',
        targetId: event.id,
        targetLabel: event.name,
        after: { name: created.name },
      });

      return created;
    });

    return toGateView(gate);
  }

  private async findOpen(eventId: string, id: string) {
    const gate = isUuid(id) ? await this.gates.find(eventId, id) : null;

    if (!gate || gate.archivedAt) {
      throw new GateNotFoundError();
    }

    return gate;
  }

  async update(eventId: string, id: string, input: GateInput): Promise<GateView> {
    const event = await this.events.find(eventId);

    await this.findOpen(eventId, id);

    const { fields } = await this.checked(eventId, input, id);

    await this.gates.inTransaction(async (transaction) => {
      await this.gates.update(transaction, id, fields);
      await this.audit.record(transaction, {
        organizationId: this.tenant.organizationId,
        action: 'GATE_CHANGED',
        targetId: event.id,
        targetLabel: event.name,
        after: { name: fields.name },
      });
    });

    return toGateView(await this.findOpen(eventId, id));
  }

  /** Staff assigned only here can use any gate afterwards, rather than none. */
  async archive(eventId: string, id: string): Promise<void> {
    const event = await this.events.find(eventId);
    const gate = await this.findOpen(eventId, id);

    await this.gates.inTransaction(async (transaction) => {
      await this.gates.archive(transaction, gate.id, this.clock.now());
      await this.audit.record(transaction, {
        organizationId: this.tenant.organizationId,
        action: 'GATE_ARCHIVED',
        targetId: event.id,
        targetLabel: event.name,
        before: { name: gate.name },
      });
      await this.staff.dropGate(transaction, {
        organizationId: gate.organizationId,
        eventId: event.id,
        gateId: gate.id,
      });
    });
  }
}
