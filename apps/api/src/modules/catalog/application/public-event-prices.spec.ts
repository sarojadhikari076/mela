import { describe, expect, it, vi } from 'vitest';

import type { ListingPricesService } from '../../discovery/index.js';

import { PRICE_STALE_MS, PublicEventPrices } from './public-event-prices.js';
import type { PublicEventsService } from './public-events.service.js';

const NOW = new Date('2030-07-01T12:00:00Z');

function prices(availability: PublicEventsService['availability']) {
  const due = vi.fn().mockResolvedValue([
    { eventId: 'broken', slug: 'broken' },
    { eventId: 'fine', slug: 'fine' },
  ]);
  const record = vi.fn().mockResolvedValue(undefined);
  const listing = { due, record } as unknown as ListingPricesService;
  const events = { availability } as unknown as PublicEventsService;
  const clock = { now: () => NOW };

  return { job: new PublicEventPrices(events, listing, clock), due, record };
}

describe('PublicEventPrices', () => {
  it("asks for prices over a minute old, and one event's failure doesn't stop the rest", async () => {
    const { job, due, record } = prices((slug) => {
      if (slug === 'broken') {
        return Promise.reject(new Error('database went away'));
      }

      return Promise.resolve({
        saleStatus: 'OPEN',
        fromPrice: { amountMinor: 2065, currency: 'GBP' },
        categories: [],
        addOns: [],
      });
    });

    await expect(job.refreshDue()).resolves.toBe(1);
    expect(due).toHaveBeenCalledWith(NOW, new Date(NOW.getTime() - PRICE_STALE_MS), 200);
    expect(record).toHaveBeenCalledExactlyOnceWith('fine', 2065, NOW);
  });

  it('records no price when nothing is on sale', async () => {
    const { job, record } = prices(() =>
      Promise.resolve({
        saleStatus: 'ENDED',
        fromPrice: null,
        categories: [],
        addOns: [],
      }),
    );

    await job.refreshDue();

    expect(record).toHaveBeenCalledWith('fine', null, NOW);
  });
});
