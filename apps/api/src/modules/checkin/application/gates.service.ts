import { Injectable } from '@nestjs/common';
import { MAX_GATES, type GateInput, type GateList, type GateView } from '@ticketpulse/contracts';
import { z } from 'zod';

import { Clock } from '../../../core/time/clock.js';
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

    return toGateView(await this.gates.create(event, fields, open.length));
  }

  private async findOpen(eventId: string, id: string) {
    const gate = z.uuid().safeParse(id).success ? await this.gates.find(eventId, id) : null;

    if (!gate || gate.archivedAt) {
      throw new GateNotFoundError();
    }

    return gate;
  }

  async update(eventId: string, id: string, input: GateInput): Promise<GateView> {
    const event = await this.events.find(eventId);

    await this.findOpen(eventId, id);

    const { fields } = await this.checked(eventId, input, id);

    await this.gates.update(event, id, fields);

    return toGateView(await this.findOpen(eventId, id));
  }

  /** Staff assigned only here can use any gate afterwards, rather than none. */
  async archive(eventId: string, id: string): Promise<void> {
    const event = await this.events.find(eventId);
    const gate = await this.findOpen(eventId, id);

    await this.gates.archive(event, gate, this.clock.now());
    await this.staff.dropGate(gate.organizationId, eventId, gate.id);
  }
}
