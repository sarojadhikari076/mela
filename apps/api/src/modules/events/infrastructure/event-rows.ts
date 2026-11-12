import { toCurrencyCode } from '@mela/contracts';
import type { EventInput, EventView } from '@mela/contracts';
import type { Prisma } from '@mela/db';

import { type MediaService } from '../../media/index.js';

/** Every event has exactly one occurrence until multi-day scheduling arrives. */
export const WITH_OCCURRENCES = {
  occurrences: { orderBy: { startsAt: 'asc' }, take: 1 },
} as const;

/**
 * The organiser's own reads, and what a save answers with, add the lineup (decision 532): one
 * more round trip, which checkout, the door and the lists don't pay for, so theirs is empty. Read
 * through the event, because `event_artist` is discovery's table and its writes stay there.
 */
export const WITH_LINEUP = {
  ...WITH_OCCURRENCES,
  lineup: {
    orderBy: { position: 'asc' },
    select: { artist: { select: { id: true, name: true } } },
  },
} as const;

export const SEARCHED_FIELDS = ['name', 'venueName', 'city'] as const;

/**
 * What buyers can reach: not taken down by Mela, from an organisation that isn't
 * suspended. Doc 14, decision 272.
 */
export const REACHABLE = {
  takenDownAt: null,
  organization: { suspendedAt: null },
} satisfies Prisma.EventWhereInput;

export type EventRow = Omit<
  EventView,
  | 'startsAt'
  | 'endsAt'
  | 'coverImageUrl'
  | 'logoImageUrl'
  | 'publishAt'
  | 'publishFailedAt'
  | 'takedown'
  | 'currency'
  | 'lineup'
> & {
  currency: string;
  takenDownAt: Date | null;
  takedownReason: string | null;
  publishAt: Date | null;
  publishFailedAt: Date | null;
  coverImageId: string | null;
  logoImageId: string | null;
  occurrences: { startsAt: Date; endsAt: Date }[];
  /** Read only where `WITH_LINEUP` asks for it; empty elsewhere. */
  lineup?: { artist: { id: string; name: string } }[];
};

/** The one place a row becomes the shape the API answers with. */
export function toView(
  { occurrences, lineup = [], ...row }: EventRow,
  media: MediaService,
): EventView {
  const [occurrence] = occurrences;

  // Every event is created with an occurrence, so this means the data is broken.
  if (!occurrence) {
    throw new Error(`Event ${row.id} has no occurrence`);
  }

  const { id, name, slug, status, eventType, summary, description } = row;
  const { venueName, venueAddress, city, timezone, feeMode, version } = row;
  const { minimumAge, refundPolicy, refundPolicyDetails, isListed, discovery } = row;

  return {
    id,
    name,
    slug,
    status,
    eventType,
    summary,
    description,
    venueName,
    venueAddress,
    city,
    timezone,
    minimumAge,
    isListed,
    refundPolicy,
    refundPolicyDetails,
    feeMode,
    currency: toCurrencyCode(row.currency),
    version,
    publishAt: row.publishAt?.toISOString() ?? null,
    publishFailedAt: row.publishFailedAt?.toISOString() ?? null,
    coverImageUrl: media.publicUrl(row.coverImageId),
    logoImageUrl: media.publicUrl(row.logoImageId),
    startsAt: occurrence.startsAt.toISOString(),
    endsAt: occurrence.endsAt.toISOString(),
    discovery,
    takedown: row.takenDownAt
      ? { at: row.takenDownAt.toISOString(), reason: row.takedownReason ?? '' }
      : null,
    cityId: row.cityId,
    venueId: row.venueId,
    lineup: lineup.map(({ artist }) => ({ artistId: artist.id, name: artist.name })),
  };
}

/**
 * The occurrence's dates are written to their own table, so they are not event columns; nor is the
 * placement, which discovery resolves first (decision 532).
 */
export function detailsOf({
  startsAt: _startsAt,
  endsAt: _endsAt,
  cityId: _city,
  venueId: _venue,
  lineup: _lineup,
  ...details
}: EventInput) {
  return details;
}
