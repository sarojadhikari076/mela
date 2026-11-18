import { Injectable, Logger } from '@nestjs/common';

import { Clock } from '#core/time/clock.js';

import { ListingPricesService } from '../../discovery/index.js';

import { PublicEventsService } from './public-events.service.js';

/** How many events one run prices. Each costs the event page's own reads: four statements. */
const PRICING_BATCH = 200;
/** A price older than this is worked out again, so a card lags its page by about a minute. */
export const PRICE_STALE_MS = 60_000;

/**
 * Keeps each listed event's card price current (decision 523). The price is the event page's own
 * `fromPrice` — the same code, the same fees, the same sold-out rules — so a card can be a minute
 * behind its page but never disagree with it about how a price is made.
 */
@Injectable()
export class PublicEventPrices {
  private readonly logger = new Logger(PublicEventPrices.name);

  constructor(
    private readonly events: PublicEventsService,
    private readonly prices: ListingPricesService,
    private readonly clock: Clock,
  ) {}

  /** Prices what is due, oldest first, and says how many it priced. */
  async refreshDue(): Promise<number> {
    const now = this.clock.now();
    const due = await this.prices.due(now, new Date(now.getTime() - PRICE_STALE_MS), PRICING_BATCH);
    let priced = 0;

    for (const { eventId, slug } of due) {
      try {
        const { fromPrice, categories } = await this.events.availability(slug);
        const paid = categories
          .flatMap(({ tickets }) => tickets)
          .filter(({ state, price }) => state === 'ON_SALE' && price.amountMinor > 0)
          .map(({ price }) => price.amountMinor);

        await this.prices.record(
          eventId,
          {
            fromPriceMinor: fromPrice?.amountMinor ?? null,
            fromPaidPriceMinor: paid.length > 0 ? Math.min(...paid) : null,
          },
          now,
        );
        priced += 1;
      } catch (error) {
        // One event's failure mustn't hold up the rest. It stays due, so the next run tries again.
        this.logger.warn({ eventId, err: error }, 'Could not price a listed event');
      }
    }

    return priced;
  }
}
