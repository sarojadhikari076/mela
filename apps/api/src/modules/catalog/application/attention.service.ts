import { Injectable } from '@nestjs/common';
import type { AttentionItem, AttentionKind, AttentionList } from '@ticketpulse/contracts';

import { Clock } from '../../../core/time/clock.js';
import { SUPPORTED_CURRENCIES } from '@ticketpulse/contracts';

import { EventsService } from '../../events/index.js';
import { PoolsService } from '../../inventory/index.js';
import { RefundsOwed } from '../../refunds/index.js';
import { attentionKindFor } from '../domain/attention.js';
import { resolveSalesStates } from '../domain/sales-state.js';
import { OptionGroupsRepository } from '../infrastructure/option-groups.repository.js';
import { TicketTypesRepository } from '../infrastructure/ticket-types.repository.js';
import { stockOf } from './ticket-types.service.js';

const EVENTS_CHECKED = 50;
const MOST_ITEMS = 50;

const URGENCY: Record<AttentionKind, number> = {
  REFUNDS_OWED: 0,
  PUBLISH_FAILED: 1,
  LOW_STOCK: 2,
  SALES_ENDING: 3,
  SOLD_OUT: 4,
  PAUSED: 5,
};

/** What every item carries, so each kind only states what it's about. */
const NOTHING_ELSE = {
  ticketTypeId: null,
  ticketName: null,
  available: 0,
  salesEndsAt: null,
  orders: null,
  amount: null,
} as const;

@Injectable()
export class AttentionService {
  constructor(
    private readonly events: EventsService,
    private readonly ticketTypes: TicketTypesRepository,
    private readonly optionGroups: OptionGroupsRepository,
    private readonly pools: PoolsService,
    private readonly refundsOwed: RefundsOwed,
    private readonly clock: Clock,
  ) {}

  async list(): Promise<AttentionList> {
    const [events, failed, owed] = await Promise.all([
      this.events.listPublished(EVENTS_CHECKED),
      this.events.listPublishFailed(EVENTS_CHECKED),
      this.refundsOwed.onCancelledEvents(EVENTS_CHECKED),
    ]);
    const eventIds = events.map(({ id }) => id);
    const [records, poolStock, optionGroups] = await Promise.all([
      this.ticketTypes.listForEvents(eventIds),
      this.pools.stockForEvents(eventIds),
      this.optionGroups.listForEvents(eventIds),
    ]);
    const stock = new Map(poolStock.map((pool) => [pool.id, pool]));
    const now = this.clock.now();

    const items = events.flatMap((event) => {
      const tickets = records
        .filter(({ eventId }) => eventId === event.id)
        .map((record) => ({ ...record, ...stockOf(record, stock, optionGroups) }));
      const states = resolveSalesStates(
        tickets,
        { status: event.status, endsAt: new Date(event.endsAt) },
        now,
      );

      return tickets.flatMap((ticket): AttentionItem[] => {
        const salesState = states.get(ticket.id) ?? 'DRAFT';
        const kind = attentionKindFor({ ...ticket, salesState }, now);

        return kind
          ? [
              {
                ...NOTHING_ELSE,
                kind,
                eventId: event.id,
                eventSlug: event.slug,
                eventName: event.name,
                ticketTypeId: ticket.id,
                ticketName: ticket.name,
                available: ticket.available,
                salesEndsAt: ticket.salesEndsAt?.toISOString() ?? null,
              },
            ]
          : [];
      });
    });

    const failures = failed.map((event): AttentionItem => ({
      ...NOTHING_ELSE,
      kind: 'PUBLISH_FAILED',
      eventId: event.id,
      eventSlug: event.slug,
      eventName: event.name,
    }));
    const refunds = await this.refundsOwedItems(owed);

    return {
      items: [...refunds, ...failures, ...items]
        .toSorted((a, b) => URGENCY[a.kind] - URGENCY[b.kind])
        .slice(0, MOST_ITEMS),
    };
  }

  /** Rarely more than one or two, because only cancelled events that still owe are listed. */
  private async refundsOwedItems(
    owed: { eventId: string; orders: number; amountMinor: number }[],
  ): Promise<AttentionItem[]> {
    return Promise.all(
      owed.map(async ({ eventId, orders, amountMinor }): Promise<AttentionItem> => {
        const event = await this.events.find(eventId);

        return {
          ...NOTHING_ELSE,
          kind: 'REFUNDS_OWED',
          eventId,
          eventSlug: event.slug,
          eventName: event.name,
          orders,
          amount: { amountMinor, currency: SUPPORTED_CURRENCIES[0] },
        };
      }),
    );
  }
}
