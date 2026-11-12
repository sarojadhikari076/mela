import type { EventInput } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

import { UnknownPlaceError } from '../domain/discovery-errors.js';
import { PlacesRepository } from '../infrastructure/places.repository.js';

/**
 * Where an event is listed, as the event module writes it: its city and venue columns, and the
 * artists whose lineup it then writes. `undefined` means the edit didn't say, so it stays.
 */
export type Placement = {
  cityId?: string | null;
  venueId?: string | null;
  artistIds?: string[];
};

/**
 * Turns what an organiser chose into what the event stores (decision 532). The shared venue and
 * artists are found or made before the event's own transaction, because they are not the
 * organiser's rows; one left unused by a save that then fails costs nothing, and staff merge
 * duplicates in the console.
 */
@Injectable()
export class EventPlacement {
  constructor(private readonly places: PlacesRepository) {}

  async resolve({
    cityId,
    venueId,
    venueName,
    venueAddress,
    lineup,
  }: EventInput): Promise<Placement> {
    return {
      ...(await this.place(cityId, venueId, venueName, venueAddress)),
      ...(await this.artists(lineup)),
    };
  }

  /** In the organiser's transaction, after the event itself is written. */
  async writeLineup(
    transaction: TenantTransaction,
    eventId: string,
    organizationId: string,
    { artistIds }: Placement,
  ): Promise<void> {
    if (artistIds !== undefined) {
      await this.places.replaceLineup(transaction, eventId, organizationId, artistIds);
    }
  }

  private async place(
    cityId: string | null | undefined,
    venueId: string | null | undefined,
    name: string,
    address: string,
  ): Promise<Pick<Placement, 'cityId' | 'venueId'>> {
    // A chosen venue says where it is, so the city follows it.
    if (venueId) {
      const venue = await this.places.canonicalVenue(venueId);

      if (!venue) {
        throw new UnknownPlaceError();
      }

      return { venueId: venue.id, cityId: venue.cityId };
    }

    if (cityId === null) {
      return { cityId: null, venueId: null };
    }

    if (cityId === undefined) {
      return venueId === null ? { venueId: null } : {};
    }

    if (!(await this.places.cityExists(cityId))) {
      throw new UnknownPlaceError();
    }

    // A city with no venue chosen: the venue typed above, found or made there.
    return venueId === null
      ? { cityId, venueId: await this.places.findOrCreateVenue({ name, address, cityId }) }
      : { cityId };
  }

  private async artists(lineup: EventInput['lineup']): Promise<Pick<Placement, 'artistIds'>> {
    if (lineup === undefined) {
      return {};
    }

    const ids = await this.places.artistIdsFor(lineup);

    if (ids.includes(null)) {
      throw new UnknownPlaceError();
    }

    return { artistIds: ids.filter((id): id is string => id !== null) };
  }
}
