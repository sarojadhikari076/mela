import { isUuid } from '@mela/contracts';
import type { CityInput, MergeCandidateList, PlatformDiscovery } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { CurationRepository } from '../../discovery/index.js';
import { EventsService } from '../../events/index.js';
import { CitySlugTakenError, PlatformTargetNotFoundError } from '../domain/platform-errors.js';
import { PlatformAuditRepository } from '../infrastructure/platform-audit.repository.js';

/** Ids come from the address or the body; one that can't exist is simply not found. */
function requireIds(...ids: string[]): void {
  if (!ids.every(isUuid)) {
    throw new PlatformTargetNotFoundError();
  }
}

/**
 * The console's Discovery page (decision 533): the featured shelf, merging duplicate artists and
 * venues, and cities. Like every other console action, each change and its platform log entry
 * are one transaction, and discovery and events each write their own tables.
 */
@Injectable()
export class PlatformDiscoveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly curation: CurationRepository,
    private readonly events: EventsService,
    private readonly log: PlatformAuditRepository,
    private readonly clock: Clock,
  ) {}

  overview(): Promise<PlatformDiscovery> {
    return this.curation.overview(this.clock.now());
  }

  candidates(kind: 'artist' | 'venue', q: string): Promise<MergeCandidateList> {
    return this.curation.candidates(kind, q).then((items) => ({ items }));
  }

  /** Only listed events still to come can be on the shelf; anything else is not found. */
  async setFeatured(eventIds: string[]): Promise<void> {
    requireIds(...eventIds);

    const now = this.clock.now();
    const found = await this.curation.listedNames(now, eventIds);
    const names = eventIds.map((id) => found.find((event) => event.id === id)?.name);

    if (names.includes(undefined)) {
      throw new PlatformTargetNotFoundError();
    }

    await this.prisma.$transaction(async (transaction) => {
      await this.curation.setFeatured(transaction, eventIds, now);
      await this.log.record(transaction, {
        action: 'DISCOVERY_FEATURED_CHANGED',
        targetType: 'SYSTEM',
        targetId: 'discovery-featured',
        targetLabel: names.length === 0 ? 'nothing' : names.join(', '),
      });
    });
  }

  async mergeArtist(id: string, intoId: string): Promise<void> {
    requireIds(id, intoId);

    const pair = await this.curation.liveArtists(id, intoId);

    if (!pair) {
      throw new PlatformTargetNotFoundError();
    }

    await this.prisma.$transaction(async (transaction) => {
      await this.curation.mergeArtist(transaction, id, intoId);
      await this.log.record(transaction, {
        action: 'ARTIST_MERGED',
        targetType: 'ARTIST',
        targetId: id,
        targetLabel: pair[0].name,
        details: { into: pair[1].name, intoId },
      });
    });
  }

  async mergeVenue(id: string, intoId: string): Promise<void> {
    requireIds(id, intoId);

    const pair = await this.curation.liveVenues(id, intoId);

    if (!pair) {
      throw new PlatformTargetNotFoundError();
    }

    await this.prisma.$transaction(async (transaction) => {
      const moved = await this.events.moveVenue(transaction, id, intoId);

      await this.curation.markVenueMerged(transaction, id, intoId);
      await this.log.record(transaction, {
        action: 'VENUE_MERGED',
        targetType: 'VENUE',
        targetId: id,
        targetLabel: pair[0].name,
        details: { into: pair[1].name, intoId, events: String(moved) },
      });
    });
  }

  async addCity(input: CityInput): Promise<void> {
    try {
      await this.prisma.$transaction(async (transaction) => {
        const city = await this.curation.createCity(transaction, input);

        await this.log.record(transaction, {
          action: 'CITY_ADDED',
          targetType: 'CITY',
          targetId: city.id,
          targetLabel: city.name,
        });
      });
    } catch (error) {
      throw isUniqueViolation(error) ? new CitySlugTakenError() : error;
    }
  }

  async changeCity(id: string, input: CityInput): Promise<void> {
    requireIds(id);

    await this.prisma.$transaction(async (transaction) => {
      const city = await this.curation.updateCity(transaction, id, input);

      if (!city) {
        throw new PlatformTargetNotFoundError();
      }

      await this.log.record(transaction, {
        action: 'CITY_CHANGED',
        targetType: 'CITY',
        targetId: id,
        targetLabel: city.name,
      });
    });
  }
}
