import type { CheckoutLineInput, EventView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EventsService } from '../../events/index.js';
import { orderQuestions, resolveBasket, type Basket, type BasketGroup } from '../domain/basket.js';
import { OptionGroupsRepository } from '../infrastructure/option-groups.repository.js';

import { CatalogSnapshots } from './catalog-snapshots.js';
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
    private readonly snapshots: CatalogSnapshots,
    private readonly events: EventsService,
    private readonly optionGroups: OptionGroupsRepository,
  ) {}

  /** For an event the caller has already read, so it is not read again here. */
  async resolve(event: EventView, lines: CheckoutLineInput[]): Promise<Basket> {
    const catalog = await this.snapshots.of(event.id);
    const byId = new Map(catalog.records.map((record) => [record.id, record]));

    return resolveBasket(
      lines,
      this.tickets.viewsOf(event, catalog).map((ticket) => ({
        ...ticket,
        priceMinor: ticket.price.amountMinor,
        currency: ticket.price.currency,
        allPoolIds: byId.get(ticket.id)?.poolIds ?? [],
      })),
      catalog.optionGroups,
    );
  }

  /**
   * Tickets a guest can be given: any entry ticket that isn't archived, whether or not it's on
   * sale, because a guest pass is often unlisted or paused. Each comes with every pool it draws on.
   */
  async guestTickets(eventId: string): Promise<GuestTicketOption[]> {
    const [event, catalog] = await Promise.all([
      this.events.find(eventId),
      this.snapshots.of(eventId),
    ]);
    const byId = new Map(catalog.records.map((record) => [record.id, record]));

    return this.tickets
      .viewsOf(event, catalog)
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
