import { Injectable } from '@nestjs/common';
import type {
  EventView,
  TicketTypeInput,
  TicketTypeList,
  TicketTypeView,
} from '@ticketpulse/contracts';
import { quoteTicket, STANDARD_FEE_SCHEDULE } from '@ticketpulse/pricing';
import { z } from 'zod';

import { parseVersion } from '../../../core/http/if-match.js';
import { EventsService } from '../../events/index.js';
import { PoolsService } from '../../inventory/index.js';
import { TicketTypeNotFoundError } from '../domain/ticket-type-errors.js';
import {
  TicketTypesRepository,
  type TicketTypeRecord,
} from '../infrastructure/ticket-types.repository.js';

/** The server calculates every price. See rule 2 in docs/00-start-here.md. */
function toView(record: TicketTypeRecord, { feeMode }: EventView): TicketTypeView {
  const { id, name, description, kind, priceMinor, currency, poolIds, version } = record;
  const quote = quoteTicket(priceMinor, feeMode, STANDARD_FEE_SCHEDULE);

  return {
    id,
    name,
    description,
    kind,
    poolIds,
    version,
    price: { amountMinor: priceMinor, currency },
    buyerPays: { amountMinor: quote.buyerPaysMinor, currency },
    organiserReceives: { amountMinor: quote.organiserReceivesMinor, currency },
  };
}

@Injectable()
export class TicketTypesService {
  constructor(
    private readonly ticketTypes: TicketTypesRepository,
    private readonly events: EventsService,
    private readonly pools: PoolsService,
  ) {}

  async list(eventId: string): Promise<TicketTypeList> {
    const event = await this.events.find(eventId);
    const records = await this.ticketTypes.list(eventId);

    return { items: records.map((record) => toView(record, event)) };
  }

  async create(eventId: string, input: TicketTypeInput): Promise<TicketTypeView> {
    const event = await this.events.find(eventId);

    await this.pools.assertInEvent(eventId, input.poolIds);

    return toView(await this.ticketTypes.create(eventId, input), event);
  }

  async update(
    eventId: string,
    ticketTypeId: string,
    ifMatch: string | undefined,
    input: TicketTypeInput,
  ): Promise<TicketTypeView> {
    const event = await this.events.find(eventId);

    if (!z.uuid().safeParse(ticketTypeId).success) {
      throw new TicketTypeNotFoundError();
    }

    const version = parseVersion(ifMatch);

    await this.pools.assertInEvent(eventId, input.poolIds);

    return toView(await this.ticketTypes.update(ticketTypeId, eventId, version, input), event);
  }
}
