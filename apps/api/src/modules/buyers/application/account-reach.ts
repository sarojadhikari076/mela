import type { AccountFamilySessions, AccountOrders } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { Clock } from '#core/time/clock.js';

import { FamilyReach, signFamilySession } from '../../hosts/index.js';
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

  /** A session for each proved mobile with a booking, as its texted code would have given. */
  async familySessions(holder: AccountHolder): Promise<AccountFamilySessions> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const now = this.clock.now();
    const phones = (await this.contacts.reachable(holder)).flatMap((contact) =>
      'phone' in contact ? [contact.phone] : [],
    );
    const reached = await Promise.all(
      phones.map(async (phone) =>
        (await this.families.bookingsOf(phone)).length > 0 ? phone : null,
      ),
    );

    return {
      items: reached
        .filter((phone) => phone !== null)
        .map((phone) => {
          const { token, expiresAt } = signFamilySession(phone, now, secret);

          return { phone, token, expiresAt: expiresAt.toISOString() };
        }),
    };
  }
}
