import type { OrderStatus } from '@mela/contracts';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { PersonalPreferences } from '../../identity/index.js';
import { ISSUE_REPORTER_UPDATE_TOPIC } from '../../issues/index.js';
import {
  BUYER_PUSH_TOPIC,
  buyerPushSchema,
  Pushes,
  type BuyerPush,
  type PushRecipient,
} from '../../notifications/index.js';
import { OccasionReach } from '../../occasions/index.js';
import { AccountsReaching, contactKey } from '../infrastructure/accounts-reaching.js';
import {
  BuyerPushFacts,
  ORDERS_PER_PAGE,
  type PushedOrder,
} from '../infrastructure/buyer-push-facts.js';

import { buyerPushWords, melaPaths, ORDERS_HEARING, type PushFacts } from './buyer-push-plans.js';

/** The events module's, written as an event is cancelled (decision 1050 listens to it). */
const EVENT_CANCELLED_TOPIC = 'event.cancelled';

const cancelledSchema = z.object({ eventId: z.uuid() });
const reporterUpdateSchema = z.object({
  issueId: z.uuid(),
  update: z.enum(['REPLY', 'RESOLVED', 'CLOSED']),
});

/**
 * Mela's pushes to buyers and families (doc 23's Push, decision 1050): to every account that
 * reaches what happened through a contact it proved, less anyone who switched that push off, on
 * every phone they're signed in to Mela on, in each phone's language. A cancelled event and a
 * team's reply are heard from the topics that already carry them.
 */
@Injectable()
export class BuyerPushesHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly facts: BuyerPushFacts,
    private readonly reaching: AccountsReaching,
    private readonly preferences: PersonalPreferences,
    private readonly pushes: Pushes,
    private readonly occasions: OccasionReach,
  ) {}

  onModuleInit(): void {
    this.registry.on(BUYER_PUSH_TOPIC, (payload) => this.send(buyerPushSchema.parse(payload)));
    this.registry.on(EVENT_CANCELLED_TOPIC, (payload) =>
      this.send({
        kind: 'EVENT_CHANGED',
        eventId: cancelledSchema.parse(payload).eventId,
        change: 'CANCELLED',
      }),
    );
    this.registry.on(ISSUE_REPORTER_UPDATE_TOPIC, async (payload) => {
      const { issueId, update } = reporterUpdateSchema.parse(payload);

      if (update === 'REPLY') {
        await this.send({ kind: 'PROBLEM_REPLY', issueId });
      }
    });
  }

  async send(push: BuyerPush): Promise<void> {
    switch (push.kind) {
      case 'TICKETS_READY':
        return this.toOrder(push, push.orderId);
      case 'EVENT_TOMORROW':
        return this.toEvent(push, push.eventId, ORDERS_HEARING.tomorrow);
      case 'EVENT_CHANGED':
        return this.toEvent(
          push,
          push.eventId,
          push.change === 'MOVED' ? ORDERS_HEARING.moved : ORDERS_HEARING.cancelled,
        );
      case 'HOUSEHOLD_ANSWERED':
        return this.toGuestsHost(push, push.bookingId, push.householdId);
      case 'BLESSING_WAITING':
        return this.toHost(push, push.bookingId, melaPaths.abroad(push.bookingId));
      case 'PROBLEM_REPLY':
        return this.toReporter(push, push.issueId);
      case 'PLAN_DUE':
        return this.toMember(push, push.occasionId, push.memberId);
    }
  }

  /**
   * A function's member, to the accounts that proved their number (decision 1116): with nothing
   * due by the time it is sent, ticked off since the morning's run, nobody is pushed.
   */
  private async toMember(push: BuyerPush, occasionId: string, memberId: string): Promise<void> {
    const member = await this.occasions.member(occasionId, memberId);

    if (!member || member.due === 0) {
      return;
    }

    const contact = { phone: member.phone };
    const userIds = (await this.reaching.byContact([contact])).get(contactKey(contact)) ?? [];
    const opens = { path: melaPaths.occasion(occasionId) };

    await this.deliver(
      push,
      { function: member.title, due: member.due },
      userIds.map((userId) => ({ userId, opens })),
    );
  }

  private async toOrder(push: BuyerPush, orderId: string): Promise<void> {
    const found = await this.facts.order(orderId);

    if (found) {
      await this.deliver(push, { event: found.eventName }, await this.recipientsOf([found.order]));
    }
  }

  /** Every order of the event, a page at a time, each account told once whatever it bought. */
  private async toEvent(
    push: BuyerPush,
    eventId: string,
    statuses: readonly OrderStatus[],
  ): Promise<void> {
    const event = await this.facts.eventName(eventId);
    const told = new Set<string>();
    let after: string | undefined;
    let page: PushedOrder[] = [];

    if (!event) {
      return;
    }

    do {
      page = await this.facts.eventOrders(eventId, statuses, after);

      const recipients = (await this.recipientsOf(page)).filter(({ userId }) => !told.has(userId));

      for (const { userId } of recipients) {
        told.add(userId);
      }

      await this.deliver(push, { event: event.name }, recipients);
      after = page.at(-1)?.id;
    } while (page.length === ORDERS_PER_PAGE);
  }

  /**
   * A household's answer, to its function's host (decision 1121): a palace booking's number, on
   * the family page's guests; or the host of a function no venue booked, on its own guests.
   */
  private async toGuestsHost(
    push: BuyerPush,
    functionId: string,
    householdId: string,
  ): Promise<void> {
    if (await this.facts.host(functionId)) {
      return this.toHost(push, functionId, melaPaths.guests(functionId));
    }

    const [phone, household] = await Promise.all([
      this.occasions.hostOf(functionId),
      this.facts.household(functionId, householdId),
    ]);

    if (!phone || !household) {
      return;
    }

    const host = { phone };
    const userIds = (await this.reaching.byContact([host])).get(contactKey(host)) ?? [];

    await this.deliver(
      push,
      { household: household.name },
      userIds.map((userId) => ({ userId, opens: { path: melaPaths.occasionGuests(functionId) } })),
    );
  }

  /** The host's family pages, to the accounts that proved the host's number. */
  private async toHost(push: BuyerPush, bookingId: string, path: string): Promise<void> {
    const host = await this.facts.host(bookingId);
    const household =
      push.kind === 'HOUSEHOLD_ANSWERED'
        ? await this.facts.household(bookingId, push.householdId)
        : null;

    if (!host || (push.kind === 'HOUSEHOLD_ANSWERED' && !household)) {
      return;
    }

    const userIds = (await this.reaching.byContact([host])).get(contactKey(host)) ?? [];

    await this.deliver(
      push,
      { household: household?.name ?? '' },
      userIds.map((userId) => ({ userId, opens: { path } })),
    );
  }

  /** Whoever reported it: the account it was made from, and accounts that proved its address. */
  private async toReporter(push: BuyerPush, issueId: string): Promise<void> {
    const issue = await this.facts.issue(issueId);

    if (!issue || issue.source === 'STAFF') {
      return;
    }

    const email = { email: issue.reporterEmail };
    const byAddress =
      issue.reporterEmail === ''
        ? []
        : ((await this.reaching.byContact([email])).get(contactKey(email)) ?? []);
    const userIds = new Set([
      ...(issue.reporterUserId ? [issue.reporterUserId] : []),
      ...byAddress,
    ]);
    const opens = { path: melaPaths.problem(issue.reference) };

    await this.deliver(
      push,
      { event: issue.event.name },
      [...userIds].map((userId) => ({ userId, opens })),
    );
  }

  /** Each account that reaches one of these orders once, opening the first of its orders. */
  private async recipientsOf(orders: readonly PushedOrder[]): Promise<PushRecipient[]> {
    const reached = await this.reaching.byContact(orders.flatMap(({ contacts }) => contacts));
    const recipients = new Map<string, PushRecipient>();

    for (const { code, contacts } of orders) {
      for (const userId of contacts.flatMap((contact) => reached.get(contactKey(contact)) ?? [])) {
        if (!recipients.has(userId)) {
          recipients.set(userId, { userId, opens: { path: melaPaths.order(code) } });
        }
      }
    }

    return [...recipients.values()];
  }

  private async deliver(
    push: BuyerPush,
    facts: PushFacts,
    recipients: readonly PushRecipient[],
  ): Promise<void> {
    if (recipients.length === 0) {
      return;
    }

    const off = await this.preferences.pushSwitchedOff(
      recipients.map(({ userId }) => userId),
      push.kind,
    );

    await this.pushes.sendEach({
      app: 'mobile',
      words: (language) => buyerPushWords(push, facts, language),
      recipients: recipients.filter(({ userId }) => !off.has(userId)),
    });
  }
}
