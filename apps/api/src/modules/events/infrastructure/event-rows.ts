import { toCurrencyCode, toTicketChannels } from '@mela/contracts';
import type { EventInput, EventView } from '@mela/contracts';
import type { Prisma } from '@mela/db';

import { type MediaService } from '../../media/index.js';

/** Every event has exactly one occurrence until multi-day scheduling arrives. */
export const WITH_OCCURRENCES = {
  occurrences: { orderBy: { startsAt: 'asc' }, take: 1 },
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
  | 'ticketChannels'
> & {
  currency: string;
  ticketChannels: string[];
  takenDownAt: Date | null;
  takedownReason: string | null;
  publishAt: Date | null;
  publishFailedAt: Date | null;
  coverImageId: string | null;
  logoImageId: string | null;
  occurrences: { startsAt: Date; endsAt: Date }[];
};

/** The one place a row becomes the shape the API answers with. */
export function toView({ occurrences, ...row }: EventRow, media: MediaService): EventView {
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
    ticketChannels: toTicketChannels(row.ticketChannels),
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
  };
}

/** The occurrence's dates are written to their own table, so they are not event columns. */
export function detailsOf({ startsAt: _startsAt, endsAt: _endsAt, ...details }: EventInput) {
  return details;
}
