import type { EventAction, EventReadiness, EventScheduleInput, EventView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService, availableActions } from '../../events/index.js';
import { PaymentProviders } from '../../payments/index.js';
import { RefundsOwed } from '../../refunds/index.js';
import {
  EventActionNotAllowedError,
  EventNotReadyError,
  EventPublishTimeInvalidError,
} from '../domain/event-lifecycle-errors.js';
import { checkReadiness } from '../domain/publish-readiness.js';
import { isValidPublishTime } from '../domain/publish-schedule.js';

import { TicketTypesService } from './ticket-types.service.js';

/** Here rather than in `events`, because the rules need tickets and `events` can't see them. */
@Injectable()
export class EventLifecycleService {
  constructor(
    private readonly events: EventsService,
    private readonly tickets: TicketTypesService,
    private readonly providers: PaymentProviders,
    private readonly owed: RefundsOwed,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async readiness(eventId: string): Promise<EventReadiness> {
    const [event, { items }] = await Promise.all([
      this.events.find(eventId),
      this.tickets.list(eventId),
    ]);
    const now = this.clock.now();
    const endsAt = new Date(event.endsAt);
    const hasSales = items.some(
      ({ stock: { sold, held, allocated } }) => sold + held + allocated > 0,
    );
    const tickets = items.map((ticket) => ({ ...ticket, capacity: ticket.stock.capacity }));
    // The event's own currency decides who would take the money (decision 434): an account opened
    // in pounds stays active after its organisation turns to rupees, which no provider takes yet.
    const canTakePayment = await this.providers.canCharge(
      this.tenant.organizationId,
      event.currency,
    );
    const owesBuyers = event.status === 'CANCELLED' && (await this.owed.onEvent(eventId));

    return {
      ...checkReadiness({ ...event, endsAt }, tickets, now, canTakePayment),
      actions: availableActions(event.status, { hasEnded: now >= endsAt, hasSales, owesBuyers }),
    };
  }

  async apply(
    eventId: string,
    action: EventAction,
    ifMatch: string | undefined,
  ): Promise<EventView> {
    const { isReady, actions } = await this.readiness(eventId);

    if (!actions.includes(action)) {
      throw new EventActionNotAllowedError();
    }

    if (action === 'PUBLISH' && !isReady) {
      throw new EventNotReadyError();
    }

    return this.events.transition(eventId, ifMatch, action);
  }

  /** Held to publishing's own rules now, so a schedule isn't a promise that can't be kept. */
  async schedule(
    eventId: string,
    input: EventScheduleInput,
    ifMatch: string | undefined,
  ): Promise<EventView> {
    const [{ isReady, actions }, event] = await Promise.all([
      this.readiness(eventId),
      this.events.find(eventId),
    ]);
    const publishAt = new Date(input.publishAt);

    if (!actions.includes('PUBLISH')) {
      throw new EventActionNotAllowedError();
    }

    if (!isReady) {
      throw new EventNotReadyError();
    }

    if (!isValidPublishTime(publishAt, new Date(event.endsAt), this.clock.now())) {
      throw new EventPublishTimeInvalidError();
    }

    return this.events.setPublishSchedule(eventId, ifMatch, publishAt);
  }

  async clearSchedule(eventId: string, ifMatch: string | undefined): Promise<EventView> {
    const { status } = await this.events.find(eventId);

    if (status !== 'DRAFT') {
      throw new EventActionNotAllowedError();
    }

    return this.events.setPublishSchedule(eventId, ifMatch, null);
  }
}
