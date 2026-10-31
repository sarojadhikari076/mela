import { randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { toSlug } from '@ticketpulse/contracts';
import type { EventInput, EventList, EventView, ListEventsQuery } from '@ticketpulse/contracts';
import { z } from 'zod';

import { EventNotFoundError, EventVersionRequiredError } from '../domain/event-errors.js';
import { EventsRepository } from '../infrastructure/events.repository.js';

const SLUG_MAX_LENGTH = 80;
const SLUG_ATTEMPTS = 3;
const UNIQUE_VIOLATION = 'P2002';

function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === UNIQUE_VIOLATION;
}

function parseVersion(ifMatch: string | undefined): number {
  const version = /^"?(\d+)"?$/.exec(ifMatch ?? '')?.[1];

  if (!version) {
    throw new EventVersionRequiredError();
  }

  return Number(version);
}

@Injectable()
export class EventsService {
  constructor(private readonly events: EventsRepository) {}

  /** Tries the plain name first, then adds a short suffix if another event already has it. */
  async create(input: EventInput): Promise<EventView> {
    const base = toSlug(input.name, SLUG_MAX_LENGTH) || 'event';

    for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt += 1) {
      const slug = attempt === 0 ? base : `${base}-${randomBytes(3).toString('hex')}`;

      try {
        return await this.events.create(input, slug);
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }
      }
    }

    throw new Error(`Could not find a free web address for "${base}"`);
  }

  list(query: ListEventsQuery): Promise<EventList> {
    return this.events.list(query);
  }

  async find(id: string): Promise<EventView> {
    const event = z.uuid().safeParse(id).success ? await this.events.find(id) : null;

    if (!event) {
      throw new EventNotFoundError();
    }

    return event;
  }

  update(id: string, ifMatch: string | undefined, input: EventInput): Promise<EventView> {
    if (!z.uuid().safeParse(id).success) {
      throw new EventNotFoundError();
    }

    return this.events.update(id, parseVersion(ifMatch), input);
  }
}
