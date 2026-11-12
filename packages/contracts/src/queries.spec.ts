import { describe, expect, it } from 'vitest';

import { manifestQuerySchema } from './checkin.js';
import { listEventsQuerySchema } from './event.js';
import { exportOrdersQuerySchema, listOrdersQuerySchema, salesTrendQuerySchema } from './orders.js';
import { pageQuerySchema } from './pagination.js';
import { exportPromoCodesQuerySchema, listPromoCodesQuerySchema } from './promotion.js';

describe('query schemas are strict (decision 551)', () => {
  it('refuses a misspelt filter on a download, which would have exported everything', () => {
    const result = exportOrdersQuerySchema.safeParse({ evnetId: crypto.randomUUID() });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.code).toBe('unrecognized_keys');
  });

  it('accepts the filters it knows', () => {
    expect(
      exportOrdersQuerySchema.safeParse({ eventId: crypto.randomUUID(), q: 'ada' }).success,
    ).toBe(true);
  });

  it.each([
    ['a plain page', pageQuerySchema],
    ['events', listEventsQuerySchema],
    ['orders', listOrdersQuerySchema],
    ['promo codes', listPromoCodesQuerySchema],
    ['a promo code download', exportPromoCodesQuerySchema],
    ['a sales trend', salesTrendQuerySchema],
    ['the door manifest', manifestQuerySchema],
  ])('refuses an unknown key on %s', (_label, schema) => {
    expect(schema.safeParse({ pgae: 2 }).success).toBe(false);
  });

  it('still fills in the defaults for a list asked for with nothing', () => {
    expect(listOrdersQuerySchema.parse({})).toMatchObject({ page: 1 });
  });
});
