import { Injectable } from '@nestjs/common';
import type {
  EventArtworkInput,
  EventInput,
  EventList,
  EventView,
  ListEventsQuery,
} from '@ticketpulse/contracts';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { TenantPrismaService } from '../../../core/tenancy/tenant-prisma.service.js';
import { MediaService } from '../../media/index.js';
import { EventEditConflictError, EventNotFoundError } from '../domain/event-errors.js';

const WITH_OCCURRENCES = {
  occurrences: { orderBy: { startsAt: 'asc' }, take: 1 },
} as const;

type EventRow = Omit<EventView, 'startsAt' | 'endsAt' | 'coverImageUrl' | 'logoImageUrl'> & {
  coverImageId: string | null;
  logoImageId: string | null;
  occurrences: { startsAt: Date; endsAt: Date }[];
};

function toView({ occurrences, ...row }: EventRow, media: MediaService): EventView {
  const [occurrence] = occurrences;

  // Every event is created with an occurrence, so this means the data is broken.
  if (!occurrence) {
    throw new Error(`Event ${row.id} has no occurrence`);
  }

  const { id, name, slug, status, description, venueName, venueAddress, city } = row;
  const { timezone, feeMode, version } = row;

  return {
    id,
    name,
    slug,
    status,
    description,
    venueName,
    venueAddress,
    city,
    timezone,
    feeMode,
    version,
    coverImageUrl: media.publicUrl(row.coverImageId),
    logoImageUrl: media.publicUrl(row.logoImageId),
    startsAt: occurrence.startsAt.toISOString(),
    endsAt: occurrence.endsAt.toISOString(),
  };
}

function detailsOf({ startsAt: _startsAt, endsAt: _endsAt, ...details }: EventInput) {
  return details;
}

@Injectable()
export class EventsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
    private readonly media: MediaService,
  ) {}

  async create(input: EventInput, slug: string): Promise<EventView> {
    const row = await this.prisma.client.event.create({
      data: {
        ...detailsOf(input),
        organizationId: this.tenant.organizationId,
        slug,
        occurrences: {
          create: { startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) },
        },
      },
      include: WITH_OCCURRENCES,
    });

    return toView(row, this.media);
  }

  async list({ limit, cursor }: ListEventsQuery): Promise<EventList> {
    const rows = await this.prisma.client.event.findMany({
      orderBy: { id: 'desc' },
      take: limit + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      include: WITH_OCCURRENCES,
    });
    const page = rows.slice(0, limit);

    return {
      items: page.map((row) => toView(row, this.media)),
      nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async listPublished(limit: number): Promise<EventView[]> {
    const rows = await this.prisma.client.event.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { id: 'desc' },
      take: limit,
      include: WITH_OCCURRENCES,
    });

    return rows.map((row) => toView(row, this.media));
  }

  async find(id: string): Promise<EventView | null> {
    const row = await this.prisma.client.event.findUnique({
      where: { id },
      include: WITH_OCCURRENCES,
    });

    return row && toView(row, this.media);
  }

  /** The version check and the write are one statement, so parallel edits can't both win. */
  update(id: string, version: number, input: EventInput): Promise<EventView> {
    return this.prisma.client.$transaction(async (transaction) => {
      const { count } = await transaction.event.updateMany({
        where: { id, version },
        data: { ...detailsOf(input), version: { increment: 1 } },
      });

      if (count === 0) {
        const exists = await transaction.event.findUnique({ where: { id }, select: { id: true } });

        throw exists ? new EventEditConflictError() : new EventNotFoundError();
      }

      // Events have one occurrence until multi-day scheduling arrives in Phase 2.
      await transaction.occurrence.updateMany({
        where: { eventId: id },
        data: { startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) },
      });

      return toView(
        await transaction.event.findUniqueOrThrow({ where: { id }, include: WITH_OCCURRENCES }),
        this.media,
      );
    });
  }

  async setArtwork(id: string, { kind, imageId }: EventArtworkInput): Promise<EventView> {
    const column = kind === 'EVENT_COVER' ? 'coverImageId' : 'logoImageId';
    const row = await this.prisma.client.event.update({
      where: { id },
      data: { [column]: imageId },
      include: WITH_OCCURRENCES,
    });

    return toView(row, this.media);
  }
}
