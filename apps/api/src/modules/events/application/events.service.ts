import { randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';
import { toSlug } from '@ticketpulse/contracts';
import type {
  EventAction,
  EventArtworkInput,
  EventInput,
  EventList,
  EventReadinessCheck,
  EventView,
  ImageUpload,
  ImageUploadInput,
  PublicEventCard,
  ImageView,
  ListEventsQuery,
} from '@ticketpulse/contracts';
import { z } from 'zod';

import { parseVersion } from '../../../core/http/if-match.js';
import type { TenantTransaction } from '../../../core/tenancy/tenant-prisma.service.js';
import { MediaService } from '../../media/index.js';
import { EventNotFoundError } from '../domain/event-errors.js';
import { EventsRepository, type EventCopy } from '../infrastructure/events.repository.js';

const SLUG_MAX_LENGTH = 80;
const SLUG_ATTEMPTS = 3;
/** The dashboard's own pages under /events, which an event's address there would hide. */
const RESERVED_SLUGS = new Set(['new']);
/** A slug as `toSlug` makes it. Anything else can't be an event's address. */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UNIQUE_VIOLATION = 'P2002';

function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === UNIQUE_VIOLATION;
}

@Injectable()
export class EventsService {
  constructor(
    private readonly events: EventsRepository,
    private readonly media: MediaService,
  ) {}

  create(input: EventInput): Promise<EventView> {
    return this.withFreeSlug(input.name, (slug) => this.events.create(input, slug));
  }

  /**
   * Tries the plain name first, then adds a short suffix if another event already has it. `work`
   * runs again from the start, because a clash aborts any transaction it was part of.
   */
  async withFreeSlug<Result>(name: string, work: (slug: string) => Promise<Result>) {
    const base = toSlug(name, SLUG_MAX_LENGTH) || 'event';

    const first = RESERVED_SLUGS.has(base) ? 1 : 0;

    for (let attempt = first; attempt < SLUG_ATTEMPTS + first; attempt += 1) {
      const slug = attempt === 0 ? base : `${base}-${randomBytes(3).toString('hex')}`;

      try {
        return await work(slug);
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

  listPublished(limit: number): Promise<EventView[]> {
    return this.events.listPublished(limit);
  }

  /** By id, or by its web address, which the dashboard uses in its own URLs. */
  async find(idOrSlug: string): Promise<EventView> {
    const event = z.uuid().safeParse(idOrSlug).success
      ? await this.events.find(idOrSlug)
      : SLUG_PATTERN.test(idOrSlug) && idOrSlug.length <= SLUG_MAX_LENGTH
        ? await this.events.findBySlug(idOrSlug)
        : null;

    if (!event) {
      throw new EventNotFoundError();
    }

    return event;
  }

  listUpcomingPublic(now: Date, limit: number): Promise<PublicEventCard[]> {
    return this.events.listUpcomingPublic(now, limit);
  }

  organiserName(id: string): Promise<string> {
    return this.events.organiserName(id);
  }

  /** Drafts and archived events answer like events that don't exist. */
  async findPublicBySlug(slug: string) {
    const event = await this.events.findPublicBySlug(slug);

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

  artworkIds(id: string) {
    return this.events.artworkIds(id);
  }

  copy(transaction: TenantTransaction, sourceId: string, copy: EventCopy): Promise<string> {
    return this.events.copy(transaction, sourceId, copy);
  }

  setCopiedArtwork(
    transaction: TenantTransaction,
    id: string,
    artwork: { coverImageId: string | null; logoImageId: string | null },
  ): Promise<void> {
    return this.events.setCopiedArtwork(transaction, id, artwork);
  }

  /** The lifecycle rules live in `catalog`, which can see tickets. See its EventLifecycleService. */
  transition(id: string, ifMatch: string | undefined, action: EventAction): Promise<EventView> {
    return this.events.transition(id, parseVersion(ifMatch), action);
  }

  setPublishSchedule(
    id: string,
    ifMatch: string | undefined,
    publishAt: Date | null,
  ): Promise<EventView> {
    return this.events.setPublishSchedule(id, parseVersion(ifMatch), publishAt);
  }

  listDuePublishes(
    now: Date,
    limit: number,
  ): Promise<{ id: string; organizationId: string; version: number }[]> {
    return this.events.listDuePublishes(now, limit);
  }

  listStartingBetween(
    from: Date,
    to: Date,
    limit: number,
  ): Promise<{ id: string; organizationId: string }[]> {
    return this.events.listStartingBetween(from, to, limit);
  }

  markPublishFailed(
    id: string,
    version: number,
    now: Date,
    missing: readonly EventReadinessCheck[],
  ): Promise<void> {
    return this.events.markPublishFailed(id, version, now, missing);
  }

  listPublishFailed(limit: number): Promise<EventView[]> {
    return this.events.listPublishFailed(limit);
  }

  async prepareImageUpload(id: string, input: ImageUploadInput): Promise<ImageUpload> {
    await this.find(id);

    return this.media.prepareUpload(id, input);
  }

  async completeImage(id: string, imageId: string): Promise<ImageView> {
    await this.find(id);

    return this.media.complete(id, imageId);
  }

  /** Doesn't change `version`, so choosing artwork can't conflict with an open editor. */
  async setArtwork(id: string, input: EventArtworkInput): Promise<EventView> {
    await this.find(id);

    if (input.imageId !== null) {
      await this.media.assertUsable(id, input.imageId, input.kind);
    }

    return this.events.setArtwork(id, input);
  }

  /** TicketPulse's decision on listing an event. See `EventsRepository.setDiscovery`. */
  setDiscovery(
    transaction: Prisma.TransactionClient,
    id: string,
    discovery: 'APPROVED' | 'REJECTED',
  ) {
    return this.events.setDiscovery(transaction, id, discovery);
  }

  /** Takes an event down with a reason, or restores it with null. */
  setTakedown(transaction: Prisma.TransactionClient, id: string, reason: string | null) {
    return this.events.setTakedown(transaction, id, reason);
  }
}
