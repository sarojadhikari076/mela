import { Injectable } from '@nestjs/common';
import type { CheckoutLineInput } from '@ticketpulse/contracts';

import { orderQuestions, resolveBasket, type Basket, type BasketGroup } from '../domain/basket.js';
import { OptionGroupsRepository } from '../infrastructure/option-groups.repository.js';
import { TicketTypesRepository } from '../infrastructure/ticket-types.repository.js';

import { TicketTypesService } from './ticket-types.service.js';

export type GuestTicketOption = {
  id: string;
  name: string;
  currency: string;
  /** The fewest places left across its pools. */
  available: number;
  poolIds: string[];
};

/** What `checkout` asks of the catalog, so it never sees tickets or their sales rules directly. */
@Injectable()
export class BasketService {
  constructor(
    private readonly tickets: TicketTypesService,
    private readonly ticketTypes: TicketTypesRepository,
    private readonly optionGroups: OptionGroupsRepository,
  ) {}

  async resolve(eventId: string, lines: CheckoutLineInput[]): Promise<Basket> {
    const [{ items }, records, groups] = await Promise.all([
      this.tickets.list(eventId),
      this.ticketTypes.list(eventId),
      this.optionGroups.list(eventId),
    ]);
    const byId = new Map(records.map((record) => [record.id, record]));

    return resolveBasket(
      lines,
      items.map((ticket) => {
        const record = byId.get(ticket.id);

        return {
          ...ticket,
          priceMinor: ticket.price.amountMinor,
          currency: ticket.price.currency,
          allPoolIds: record?.poolIds ?? [],
        };
      }),
      groups,
    );
  }

  /**
   * Tickets a guest can be given: any entry ticket that isn't archived, whether or not it's on
   * sale, because a guest pass is often unlisted or paused. Each comes with every pool it draws on.
   */
  async guestTickets(eventId: string): Promise<GuestTicketOption[]> {
    const [{ items }, records] = await Promise.all([
      this.tickets.list(eventId),
      this.ticketTypes.list(eventId),
    ]);
    const byId = new Map(records.map((record) => [record.id, record]));

    return items
      .filter(({ itemType, status }) => itemType === 'ADMISSION' && status !== 'ARCHIVED')
      .map(({ id, name, price, stock }) => ({
        id,
        name,
        currency: price.currency,
        available: stock.available,
        poolIds: byId.get(id)?.poolIds ?? [],
      }));
  }

  async orderQuestions(eventId: string, ticketTypeIds: string[]): Promise<BasketGroup[]> {
    return orderQuestions(await this.optionGroups.list(eventId), ticketTypeIds);
  }
}
