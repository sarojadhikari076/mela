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
    expect(record).toHaveBeenCalledExactlyOnceWith(
      'fine',
      { fromPriceMinor: 2065, fromPaidPriceMinor: null },
      NOW,
    );
  });

  it('records the cheapest paid ticket beside a free one, so a card can say both', async () => {
    const ticket = (amountMinor: number, state: string) => ({
      id: `${String(amountMinor)}-${state}`,
      state,
      price: { amountMinor, currency: 'NPR' },
    });
    const { job, record } = prices(() =>
      Promise.resolve({
        saleStatus: 'OPEN',
        fromPrice: { amountMinor: 0, currency: 'NPR' },
        categories: [
          { id: 'free', name: 'Free', tickets: [ticket(0, 'ON_SALE'), ticket(500, 'SOLD_OUT')] },
          {
            id: 'paid',
            name: 'Paid',
            tickets: [ticket(315_000, 'ON_SALE'), ticket(157_500, 'ON_SALE')],
          },
        ],
        addOns: [],
      } as unknown as Awaited<ReturnType<PublicEventsService['availability']>>),
    );

    await job.refreshDue();

    expect(record).toHaveBeenCalledWith(
      'fine',
      { fromPriceMinor: 0, fromPaidPriceMinor: 157_500 },
      NOW,
    );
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

    expect(record).toHaveBeenCalledWith(
      'fine',
      { fromPriceMinor: null, fromPaidPriceMinor: null },
      NOW,
    );
  });
});
