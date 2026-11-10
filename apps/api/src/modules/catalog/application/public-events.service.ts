import { isOfferedAddOn, isPubliclyListed } from '@mela/contracts';
import type {
  BrandColorId,
  OptionGroupView,
  PublicAvailability,
  PublicEvent,
  PublicEventList,
  PublicTicket,
  TicketTypeView,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { TicketCategoriesRepository } from '../infrastructure/ticket-categories.repository.js';

import { CatalogSnapshots } from './catalog-snapshots.js';
import { optionGroupViews } from './option-groups.service.js';
import { TicketTypesService } from './ticket-types.service.js';

const PUBLIC_STATES: Partial<Record<TicketTypeView['salesState'], PublicTicket['state']>> = {
  ON_SALE: 'ON_SALE',
  SCHEDULED: 'NOT_YET',
  WAITING_FOR_RELEASE: 'NEXT_RELEASE',
  PAUSED: 'PAUSED',
  SOLD_OUT: 'SOLD_OUT',
};

const UPCOMING_LIMIT = 24;

/** Who sells an event, and the colour their page is accented with. */
type Organiser = { name: string; brandColor: BrandColorId };

function toPublicOptions(
  ticket: TicketTypeView,
  groups: OptionGroupView[],
): PublicTicket['options'] {
  return groups
    .filter(({ id, scope }) => ticket.optionGroupIds.includes(id) && scope === 'PER_ITEM')
    .map((group) => ({
      id: group.id,
      name: group.name,
      description: group.description,
      type: group.type,
      isRequired: group.isRequired,
      isSensitive: group.isSensitive,
      choices: group.choices.map((choice) => ({
        id: choice.id,
        name: choice.name,
        priceChange: choice.priceChange,
        isAvailable: choice.stock === null || choice.stock.available > 0,
      })),
    }));
}

/** Buyers have no organisation, so the event's own slug decides which tenant this runs as. */
@Injectable()
export class PublicEventsService {
  constructor(
    private readonly cls: ClsService,
    private readonly tenant: TenantContext,
    private readonly events: EventsService,
    private readonly tickets: TicketTypesService,
    private readonly snapshots: CatalogSnapshots,
    private readonly categories: TicketCategoriesRepository,
    private readonly clock: Clock,
  ) {}

  private async asEventTenant<Result>(
    slug: string,
    work: (id: string, organiser: Organiser) => Promise<Result>,
  ): Promise<Result> {
    const { id, organizationId, organization } = await this.events.findPublicBySlug(slug);

    return this.cls.run(() => {
      this.tenant.enter(organizationId);

      return work(id, organization);
    });
  }

  /** Only what a card needs, soonest first, across every organiser. */
  async listUpcoming(): Promise<PublicEventList> {
    return { items: await this.events.listUpcomingPublic(this.clock.now(), UPCOMING_LIMIT) };
  }

  find(slug: string): Promise<PublicEvent> {
    return this.asEventTenant(slug, async (id, organiser) => ({
      ...(await this.events.find(id)),
      organiserName: organiser.name,
      brandColor: organiser.brandColor,
    }));
  }

  availability(slug: string): Promise<PublicAvailability> {
    return this.asEventTenant(slug, async (id) => {
      const event = await this.events.find(id);

      if (event.status === 'CANCELLED') {
        return { saleStatus: 'CANCELLED', fromPrice: null, categories: [], addOns: [] };
      }

      // One snapshot serves the tickets, their prices and their options, which each read their own.
      const [catalog, categories] = await Promise.all([
        this.snapshots.of(id),
        this.categories.list(id),
      ]);
      const items = this.tickets.viewsOf(event, catalog);
      const prices = this.tickets.allInPrices(event, catalog);
      const groups = optionGroupViews(catalog);
      const toPublic = (ticket: TicketTypeView): PublicTicket => {
        const { amountMinor, currency } = ticket.buyerPays;

        return {
          id: ticket.id,
          name: ticket.name,
          description: ticket.description,
          imageUrl: ticket.imageUrl,
          state: PUBLIC_STATES[ticket.salesState] ?? 'ENDED',
          price: { amountMinor: prices.get(ticket.id) ?? amountMinor, currency },
          isMinimum: ticket.kind === 'DONATION',
          salesStartsAt: ticket.salesStartsAt,
          minimumAge: ticket.minimumAge,
          minPerOrder: ticket.minPerOrder,
          maxPerOrder: ticket.maxPerOrder,
          options: toPublicOptions(ticket, groups),
        };
      };
      const listed = items.filter(isPubliclyListed).map(toPublic);
      const [cheapest] = listed
        .filter(({ state }) => state === 'ON_SALE')
        .toSorted((a, b) => a.price.amountMinor - b.price.amountMinor);

      return {
        saleStatus: this.clock.now() >= new Date(event.endsAt) ? 'ENDED' : 'OPEN',
        fromPrice: cheapest?.price ?? null,
        categories: categories.flatMap(({ id: categoryId, name }) => {
          const inCategory = items.filter((ticket) => ticket.categoryId === categoryId);
          const shown = listed.filter((ticket) => inCategory.some(({ id }) => id === ticket.id));

          return shown.length === 0 ? [] : [{ id: categoryId, name, tickets: shown }];
        }),
        addOns: items.filter(isOfferedAddOn).map((ticket) => ({
          ...toPublic(ticket),
          parentIds: ticket.parentIds,
          maxPerParent: ticket.maxPerParent,
        })),
      };
    });
  }
}
