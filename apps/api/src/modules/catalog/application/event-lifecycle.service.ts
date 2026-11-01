import { Injectable } from '@nestjs/common';
import type { EventAction, EventReadiness, EventView } from '@ticketpulse/contracts';

import { Clock } from '../../../core/time/clock.js';
import { EventsService, availableActions } from '../../events/index.js';
import {
  EventActionNotAllowedError,
  EventNotReadyError,
} from '../domain/event-lifecycle-errors.js';
import { checkReadiness } from '../domain/publish-readiness.js';
import { TicketTypesService } from './ticket-types.service.js';

/** Here rather than in `events`, because the rules need tickets and `events` can't see them. */
@Injectable()
export class EventLifecycleService {
  constructor(
    private readonly events: EventsService,
    private readonly tickets: TicketTypesService,
    private readonly clock: Clock,
  ) {}

  async readiness(eventId: string): Promise<EventReadiness> {
    const [event, { items }] = await Promise.all([
      this.events.find(eventId),
      this.tickets.list(eventId),
    ]);
    const now = this.clock.now();
    const endsAt = new Date(event.endsAt);
    const hasSales = items.some(({ stock: { sold, held } }) => sold + held > 0);
    const tickets = items.map((ticket) => ({ ...ticket, capacity: ticket.stock.capacity }));

    return {
      ...checkReadiness({ ...event, endsAt }, tickets, now),
      actions: availableActions(event.status, { hasEnded: now >= endsAt, hasSales }),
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
}
