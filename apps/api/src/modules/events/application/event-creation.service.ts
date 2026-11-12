import type { EventInput, EventView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { SmsSender } from '#core/sms/sms-sender.js';

import { OrganizationsService } from '../../organizations/index.js';
import { assertTicketChannels } from '../domain/ticket-channels.js';

import { EventsService } from './events.service.js';

/**
 * Making an event, in its organisation's own currency (decision 433), which the event then keeps
 * (decision 430), and editing one. Apart from `EventsService` because only a request does either:
 * the worker loads `EventsService` through `EventsWorkerModule`, which has nothing that reads an
 * organisation or knows whether this server can send SMS.
 */
@Injectable()
export class EventCreation {
  constructor(
    private readonly events: EventsService,
    private readonly organizations: OrganizationsService,
    private readonly sms: SmsSender,
  ) {}

  async create(input: EventInput): Promise<EventView> {
    const { currency } = await this.organizations.current();

    this.assertChannels(input, currency);

    return this.events.create(input, currency);
  }

  /** The currency is the event's own, which never changes once it is made. */
  async update(id: string, ifMatch: string | undefined, input: EventInput): Promise<EventView> {
    if (input.ticketChannels !== undefined) {
      this.assertChannels(input, (await this.events.find(id)).currency);
    }

    return this.events.update(id, ifMatch, input);
  }

  private assertChannels({ ticketChannels }: EventInput, currency: string): void {
    assertTicketChannels({
      channels: ticketChannels,
      currency,
      isSmsAvailable: this.sms.isAvailable,
    });
  }
}
