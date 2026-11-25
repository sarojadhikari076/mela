import type { AccountFamilySessions, AccountOrders } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { Clock } from '#core/time/clock.js';

import { FamilyReach, signFamilySession } from '../../hosts/index.js';
import { OccasionReach } from '../../occasions/index.js';
import { OrdersRepository, signOrder } from '../../orders/index.js';

import { AccountContacts, type AccountHolder } from './account-contacts.js';

/** The most orders an account lists, as Find my tickets lists for one contact. */
const ACCOUNT_ORDERS_LIMIT = 100;

/**
 * What a buyer account reaches (ADR 0012, decision 1033): the orders placed with its proved
 * contacts, each with the token its email's link carries, and a family session for each proved
 * mobile a palace booking knows. Asked afresh every time, so a contact removed reaches nothing.
 */
@Injectable()
export class AccountReach {
  constructor(
    private readonly contacts: AccountContacts,
    private readonly buyerOrders: OrdersRepository,
    private readonly families: FamilyReach,
    private readonly occasions: OccasionReach,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  async orders(holder: AccountHolder): Promise<AccountOrders> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const found = (
      await Promise.all(
        (await this.contacts.reachable(holder)).map((contact) =>
          this.buyerOrders.listForBuyer(contact),
        ),
      )
    ).flat();
    const byId = new Map(found.map((order) => [order.id, order]));

    return {
      orders: [...byId.values()]
        .sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime())
        .slice(0, ACCOUNT_ORDERS_LIMIT)
        .map(({ id, code, status, event }) => ({
          code,
          status,
          eventName: event.name,
          startsAt: event.occurrences[0]?.startsAt.toISOString() ?? null,
          timezone: event.timezone,
          venueName: event.venueName,
          city: event.city,
          token: signOrder(id, secret),
        })),
    };
  }

  /**
   * A session for each proved mobile with a booking or a function (K1.2), as its texted code would have given, carrying
   * when the mobile was really proved (decision 1059): the sagun ledger asks for a proof from the
   * last day, which a session made today from a code typed months ago is not. The mobile it signs
   * in with has no proof date here, so its session never counts as fresh for the ledger.
   */
  async familySessions(holder: AccountHolder): Promise<AccountFamilySessions> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const now = this.clock.now();
    const phones = (await this.contacts.reaching(holder)).flatMap(({ contact, provedAt }) =>
      'phone' in contact ? [{ phone: contact.phone, provedAt }] : [],
    );
    const reached = await Promise.all(
      phones.map(async (reach) => ((await this.opensAFamilyPage(reach.phone)) ? reach : null)),
    );

    return {
      items: reached
        .filter((reach) => reach !== null)
        .map(({ phone, provedAt }) => {
          const { token, expiresAt } = signFamilySession(phone, now, secret, provedAt);

          return { phone, token, expiresAt: expiresAt.toISOString() };
        }),
    };
  }

  /** A palace booking the number is on, or a function it belongs to. */
  private async opensAFamilyPage(phone: string): Promise<boolean> {
    return (
      (await this.occasions.reaches(phone)) || (await this.families.bookingsOf(phone)).length > 0
    );
  }
}
