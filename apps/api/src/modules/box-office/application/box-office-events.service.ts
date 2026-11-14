import {
  homeSmsCountryOf,
  type BoxOfficeEvent,
  type BoxOfficeEventList,
  type EventView,
} from '@mela/contracts';
import { inCurrency, quoteTicket } from '@mela/pricing';
import { Injectable } from '@nestjs/common';

import { SmsSender } from '#core/sms/sms-sender.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { BasketService } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { FeatureGate, OrganizationPolicies } from '../../platform-settings/index.js';
import { AllocationsRepository } from '../infrastructure/allocations.repository.js';

/** Enough for any organiser's season; the door app lists what is selling now. */
const MAX_EVENTS = 50;

/**
 * What a member can sell at each event they work (decision 457): what is left of what was set
 * aside for them, and for anyone but a Seller, open stock too, each at its all-in price.
 */
@Injectable()
export class BoxOfficeEvents {
  constructor(
    private readonly events: EventsService,
    private readonly catalog: BasketService,
    private readonly allocations: AllocationsRepository,
    private readonly policies: OrganizationPolicies,
    private readonly features: FeatureGate,
    private readonly sms: SmsSender,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async list(): Promise<BoxOfficeEventList> {
    const now = this.clock.now().getTime();
    const selling = (await this.events.listPublished(MAX_EVENTS, new Date(now)))
      .filter(({ endsAt }) => Date.parse(endsAt) > now)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    const items = await Promise.all(selling.map((event) => this.eventFor(event)));

    // A Seller sees only the events something was set aside for them at.
    return { items: items.filter(({ tickets }) => tickets.length > 0) };
  }

  private async eventFor(event: EventView): Promise<BoxOfficeEvent> {
    const { userId, role } = this.tenant.member;
    const [tickets, allocations, terms, features] = await Promise.all([
      this.catalog.boxOfficeTickets(event.id),
      this.allocations.forSeller(event.id, userId),
      this.policies.chargeTermsFor(this.tenant.organizationId, event.currency),
      this.features.featuresFor(this.tenant.organizationId),
    ]);
    const byTicket = new Map(
      allocations.map((allocation) => [allocation.ticketTypeId, allocation]),
    );
    const money = inCurrency(event.currency);
    const schedule = terms.fee;

    return {
      id: event.id,
      name: event.name,
      startsAt: event.startsAt,
      timezone: event.timezone,
      tickets: tickets.flatMap(({ id, name, priceMinor, available }) => {
        const allocation = byTicket.get(id);

        if (!allocation && role === 'seller') {
          return [];
        }

        return [
          {
            ticketTypeId: id,
            name,
            price: money(quoteTicket(priceMinor, event.feeMode, schedule).buyerPaysMinor),
            available: allocation ? allocation.quantity - allocation.sold : Math.max(available, 0),
            isAllocated: allocation !== undefined,
          },
        ];
      }),
      smsCountries: features.sms ? this.sms.countries : [],
      smsFeeAtHome: money(terms.sms?.home ?? 0),
      smsFeeAbroad: money(terms.sms?.abroad ?? 0),
      homeCountry: homeSmsCountryOf(event.currency),
    };
  }
}
