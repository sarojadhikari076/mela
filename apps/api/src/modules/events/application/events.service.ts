import { randomBytes } from 'node:crypto';

import type {
  CurrencyCode,
  EventAction,
  EventArtworkInput,
  EventInput,
  EventList,
  EventReadinessCheck,
  EventView,
  ImageUpload,
  ImageUploadInput,
  ImageView,
  ListEventsQuery,
} from '@mela/contracts';
import { isUuid, toSlug } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { parseVersion } from '#core/http/if-match.js';
import type { Page } from '#core/queue/batches.js';
import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

import { MediaService } from '../../media/index.js';
import { EventNotFoundError } from '../domain/event-errors.js';
import {
  EventsRepository,
  type EventCopy,
  type Placed,
} from '../infrastructure/events.repository.js';
import { PublicEventsRepository } from '../infrastructure/public-events.repository.js';

import { EventTransitions } from './event-transitions.service.js';

const SLUG_MAX_LENGTH = 80;
const SLUG_ATTEMPTS = 3;
/** The dashboard's own pages under /events, which an event's address there would hide. */
const RESERVED_SLUGS = new Set(['new']);
/** A slug as `toSlug` makes it. Anything else can't be an event's address. */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type SetCopiedArtworkArgs = { coverImageId: string | null; logoImageId: string | null };

@Injectable()
export class EventsService {
  constructor(
    private readonly events: EventsRepository,
    private readonly public_: PublicEventsRepository,
    private readonly transitions: EventTransitions,
    private readonly media: MediaService,
  ) {}

  /**
   * In `currency` for good: an event keeps the one it is made in (decision 430). Placed where
   * discovery resolved (decision 532), with its lineup written in the same transaction. A palace
   * family's function is made by its booking and counts against no plan (decision 936).
   */
  create(
    input: EventInput,
    currency: CurrencyCode,
    placed: Placed,
    { isFunction = false }: { isFunction?: boolean } = {},
  ): Promise<EventView> {
    return this.withFreeSlug(input.name, (slug) =>
      this.events.create({ input, slug, currency, placed, isFunction }),
    );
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

  listPublished(limit: number, endingAfter?: Date): Promise<EventView[]> {
    return this.events.listPublished(limit, endingAfter);
  }

  /** By id, or by its web address, which the dashboard uses in its own URLs. */
  /** `withLineup` for the organiser's own read; every other caller leaves the lineup empty. */
  async find(idOrSlug: string, withLineup = false): Promise<EventView> {
    const event = isUuid(idOrSlug)
      ? await this.events.find(idOrSlug, withLineup)
      : SLUG_PATTERN.test(idOrSlug) && idOrSlug.length <= SLUG_MAX_LENGTH
        ? await this.events.findBySlug(idOrSlug, withLineup)
        : null;

    if (!event) {
      throw new EventNotFoundError();
    }

    return event;
  }

  organiser(id: string) {
    return this.public_.organiser(id);
  }

  /** Drafts and archived events answer like events that don't exist. */
  async findPublicBySlug(slug: string) {
    const event = await this.public_.findBySlug(slug);

    if (!event) {
      throw new EventNotFoundError();
    }

    return event;
  }

  update(id: string, ifMatch: string | undefined, input: EventInput): Promise<EventView> {
    if (!isUuid(id)) {
      throw new EventNotFoundError();
    }

    return this.transitions.update(id, parseVersion(ifMatch), input);
  }

  artworkIds(id: string) {
    return this.events.artworkIds(id);
  }

  eventsLimit(): Promise<number> {
    return this.events.eventsLimit();
  }

  copy(transaction: TenantTransaction, sourceId: string, copy: EventCopy): Promise<string> {
    return this.events.copy(transaction, sourceId, copy);
  }

  setCopiedArtwork(
    transaction: TenantTransaction,
    id: string,
    artwork: SetCopiedArtworkArgs,
  ): Promise<void> {
    return this.events.setCopiedArtwork(transaction, id, artwork);
  }

  /** The lifecycle rules live in `catalog`, which can see tickets. See its EventLifecycleService. */
  transition(id: string, ifMatch: string | undefined, action: EventAction): Promise<EventView> {
    return this.transitions.transition(id, parseVersion(ifMatch), action);
  }

  setPublishSchedule(
    id: string,
    ifMatch: string | undefined,
    publishAt: Date | null,
  ): Promise<EventView> {
    return this.transitions.setPublishSchedule(id, parseVersion(ifMatch), publishAt);
  }

  listDuePublishes(
    now: Date,
    limit: number,
  ): Promise<{ id: string; organizationId: string; version: number }[]> {
    return this.public_.listDuePublishes(now, limit);
  }

  listStartingBetween(
    from: Date,
    to: Date,
    page: Page,
  ): Promise<{ id: string; organizationId: string }[]> {
    return this.public_.listStartingBetween(from, to, page);
  }

  markPublishFailed(
    id: string,
    version: number,
    now: Date,
    missing: readonly EventReadinessCheck[],
  ): Promise<void> {
    return this.transitions.markPublishFailed(id, version, now, missing);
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

  /** Mela's decision on listing an event. See `PublicEventsRepository.setDiscovery`. */
  setDiscovery(
    transaction: Prisma.TransactionClient,
    id: string,
    discovery: 'APPROVED' | 'REJECTED',
  ) {
    return this.public_.setDiscovery(transaction, id, discovery);
  }

  /** Takes an event down with a reason, or restores it with null. */
  moveVenue(transaction: Prisma.TransactionClient, fromId: string, toId: string) {
    return this.public_.moveVenue(transaction, fromId, toId);
  }

  setTakedown(transaction: Prisma.TransactionClient, id: string, reason: string | null) {
    return this.public_.setTakedown(transaction, id, reason);
  }
}
