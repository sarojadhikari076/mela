import type { OrderEvent } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import type { Translate } from './audit-sentences.js';
import { describeOrderEvent } from './order-sentences.js';

/** Says back the key and its values, so a test reads which message was asked for, with what. */
const echo: Translate = (key, values) =>
  values === undefined ? key : `${key} ${JSON.stringify(values)}`;

const event = (type: OrderEvent['type'], data: OrderEvent['data']): OrderEvent => ({
  id: '019a0000-0000-7000-8000-000000000001',
  type,
  data,
  actorName: 'Asha Admin',
  occurredAt: '2026-11-23T09:00:00.000Z',
});

describe('what an order’s timeline says happened', () => {
  it('says what was paid, in the order’s currency, and the promo code under it', () => {
    expect(
      describeOrderEvent(
        event('ORDER_PLACED', { totalMinor: '2500', promoCode: 'EARLY' }),
        'GBP',
        echo,
      ),
    ).toEqual({
      title: 'event.paid {"amount":"£25.00"}',
      detail: 'event.promoCode {"code":"EARLY"}',
    });
  });

  it('names the buyer’s changed fields once each, in the reader’s words', () => {
    expect(
      describeOrderEvent(event('BUYER_CHANGED', { fields: 'email, email, phone' }), 'NPR', echo)
        .detail,
    ).toBe('field.email, field.phone');
  });
});
