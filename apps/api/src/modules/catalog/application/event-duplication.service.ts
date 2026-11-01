import { Injectable } from '@nestjs/common';
import type { EventDuplicateInput, EventView } from '@ticketpulse/contracts';

import { Clock } from '../../../core/time/clock.js';
import { EventsService } from '../../events/index.js';
import { PoolsService } from '../../inventory/index.js';
import { MediaService } from '../../media/index.js';
import { PromoCodesService } from '../../promotions/index.js';
import { planCopy } from '../domain/event-copy.js';
import { EventStartInPastError } from '../domain/event-lifecycle-errors.js';
import { EventCopyRepository } from '../infrastructure/event-copy.repository.js';
import { OptionGroupsRepository } from '../infrastructure/option-groups.repository.js';
import { TicketCategoriesRepository } from '../infrastructure/ticket-categories.repository.js';
import { TicketTypesRepository } from '../infrastructure/ticket-types.repository.js';

/** Here rather than in `events`, because a copy reaches tickets, options, pools and images. */
@Injectable()
export class EventDuplicationService {
  constructor(
    private readonly events: EventsService,
    private readonly copies: EventCopyRepository,
    private readonly pools: PoolsService,
    private readonly media: MediaService,
    private readonly promotions: PromoCodesService,
    private readonly categories: TicketCategoriesRepository,
    private readonly tickets: TicketTypesRepository,
    private readonly optionGroups: OptionGroupsRepository,
    private readonly clock: Clock,
  ) {}

  /** Any status can be copied, because last year's archived event is the usual starting point. */
  async duplicate(sourceId: string, input: EventDuplicateInput): Promise<EventView> {
    const source = await this.events.find(sourceId);
    const startsAt = new Date(input.startsAt);

    if (startsAt <= this.clock.now()) {
      throw new EventStartInPastError();
    }

    const shiftMs = startsAt.getTime() - Date.parse(source.startsAt);
    const [artwork, categories, records, poolStock, groups, promoCodes] = await Promise.all([
      this.events.artworkIds(sourceId),
      this.categories.list(sourceId),
      this.tickets.list(sourceId),
      this.pools.stock(sourceId),
      this.optionGroups.list(sourceId),
      this.promotions.listRecords(sourceId),
    ]);
    const plan = planCopy(records, poolStock, groups);
    const { coverImageId, logoImageId } = artwork;
    const images = await this.media.copyFiles(
      sourceId,
      [coverImageId, logoImageId, ...plan.imageIds].filter((id) => id !== null),
    );
    const eventId = await this.events.withFreeSlug(input.name, (slug) =>
      this.copies.copy({
        sourceId,
        sourceName: source.name,
        name: input.name,
        slug,
        startsAt,
        endsAt: new Date(Date.parse(source.endsAt) + shiftMs),
        shiftMs,
        artwork,
        images,
        pools: poolStock.filter(({ id }) => plan.poolIds.has(id)),
        categories,
        tickets: plan.tickets,
        groups,
        promoCodes,
      }),
    );

    return this.events.find(eventId);
  }
}
