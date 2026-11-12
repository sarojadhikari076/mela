import type { EventView } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import type { BasketGroup } from '../../catalog/index.js';

import { toCheckoutView, type CheckoutViewArgs } from './checkout-view.js';

/**
 * Doc 18's Phase 5, item 4. The file says this function is "pure, so a test can check what a
 * buyer would see without a database or a renderer", and this is that test: no HTTP, no hold and
 * no real clock.
 *
 * Two things here are decisions rather than copying:
 *
 * - **a lapsed hold reads as expired**, judged on the server's clock and not the browser's, so a
 *   buyer who left the tab open overnight is not shown a payable basket;
 * - **a line's total comes from the priced line at the same index**, which is a coupling to
 *   `priceOf` that nothing else states. Reorder the priced lines and every total lands against
 *   the wrong ticket name, with the right-looking sum at the bottom.
 */
const EVENT: EventView = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Riverside Festival',
  slug: 'riverside-festival',
  status: 'PUBLISHED',
  publishAt: null,
  publishFailedAt: null,
  eventType: 'FESTIVAL',
  summary: '',
  description: '',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  minimumAge: null,
  refundPolicy: 'UP_TO_7_DAYS',
  refundPolicyDetails: '',
  feeMode: 'PASS_ON',
  currency: 'GBP',
  coverImageUrl: null,
  logoImageUrl: null,
  startsAt: '2030-07-02T15:00:00.000Z',
  endsAt: '2030-07-04T22:00:00.000Z',
  version: 1,
  isListed: false,
  discovery: 'APPROVED',
  takedown: null,
  cityId: null,
  venueId: null,
  lineup: [],
};

const NOW = new Date('2030-06-01T12:00:00.000Z');

const line = (id: string, name: string, unitPriceMinor: number, quantity = 1) => ({
  id,
  ticketTypeId: `type-${id}`,
  name,
  unitPriceMinor,
  quantity,
  choiceNames: [],
  answers: [],
  itemType: 'ADMISSION' as const,
  attendees: [],
});

const args = (change: Partial<CheckoutViewArgs> = {}): CheckoutViewArgs => ({
  record: {
    id: 'checkout-1',
    status: 'OPEN',
    expiresAt: new Date(NOW.getTime() + 600_000),
    firstName: 'Ada',
    lastName: 'Byron',
    email: 'ada@example.com',
    phone: '07700 900123',
    phoneChannel: null,
    phoneVerifiedAt: null,
    addressLine1: '1 Clifton Road',
    addressLine2: '',
    city: 'Bristol',
    postcode: 'BS1 5TR',
    country: 'GB',
    ageConfirmed: false,
    minimumAge: null,
    promoCode: null,
    orderAnswers: [],
    currency: 'GBP',
    feeMode: 'PASS_ON',
    vatRateBp: 2_000,
    feePercentBp: 150,
    feeFixedMinor: 35,
    feeCapMinor: 500,
    smsFeeHomeMinor: 25,
    smsFeeAbroadMinor: 40,
    discountType: null,
    discountValue: null,
    discountTicketTypeIds: [],
    items: [line('a', 'Weekend Pass', 10_000)],
    ...change.record,
  },
  event: EVENT,
  order: null,
  questions: [],
  now: NOW,
  paymentProviders: ['STRIPE'],
  smsCountries: ['NP', 'GB'],
  ...change,
});

describe('a checkout as the buyer sees it', () => {
  it('shows the basket priced, with the event it is for', () => {
    const view = toCheckoutView(args());

    expect(view).toMatchObject({
      status: 'OPEN',
      eventSlug: 'riverside-festival',
      eventName: 'Riverside Festival',
      event: { venueName: 'Riverside Park', city: 'Bristol' },
      lines: [{ name: 'Weekend Pass', unitPrice: { amountMinor: 10_000, currency: 'GBP' } }],
      orderCode: null,
      orderToken: null,
    });
  });

  describe('a hold that has run out', () => {
    const lapsed = { expiresAt: new Date(NOW.getTime() - 1_000) };

    it('reads as expired on the server clock, whatever the row says', () => {
      expect(toCheckoutView(args({ record: { ...args().record, ...lapsed } })).status).toBe(
        'EXPIRED',
      );
    });

    it('is still open a second before it runs out', () => {
      const almost = { expiresAt: new Date(NOW.getTime() + 1_000) };

      expect(toCheckoutView(args({ record: { ...args().record, ...almost } })).status).toBe('OPEN');
    });

    /** On the boundary it is gone: `expiresAt` is when the hold ended, not the last moment of it. */
    it('is expired exactly on its expiry', () => {
      expect(toCheckoutView(args({ record: { ...args().record, expiresAt: NOW } })).status).toBe(
        'EXPIRED',
      );
    });

    /**
     * Only an open checkout lapses. A paid one keeps saying so forever, or a buyer who comes back
     * to their confirmation a week later is told their purchase expired.
     */
    it.each(['COMPLETED', 'CANCELLED', 'REFUNDED'] as const)('leaves a %s one alone', (status) => {
      expect(toCheckoutView(args({ record: { ...args().record, ...lapsed, status } })).status).toBe(
        status,
      );
    });
  });

  it('puts each line total against its own line', () => {
    const view = toCheckoutView(
      args({
        record: {
          ...args().record,
          items: [
            line('a', 'Weekend Pass', 10_000, 2),
            line('b', 'Parking', 2_000),
            line('c', 'Camping', 3_500, 3),
          ],
        },
      }),
    );

    expect(view.lines.map(({ name, total }) => [name, total.amountMinor])).toEqual([
      ['Weekend Pass', 20_000],
      ['Parking', 2_000],
      ['Camping', 10_500],
    ]);
  });

  it('shows a question with the answer already given, and an unanswered one empty', () => {
    const SHIRT = '22222222-2222-4222-8222-222222222222';
    const SMALL = '33333333-3333-4333-8333-333333333333';
    const FOOD = '44444444-4444-4444-8444-444444444444';
    const question = (id: string, name: string, choiceId: string): BasketGroup => ({
      id,
      name,
      description: '',
      type: 'SINGLE_CHOICE',
      scope: 'PER_ORDER',
      isRequired: false,
      isSensitive: false,
      ticketTypeIds: [],
      choices: [{ id: choiceId, name: 'Small', priceChangeMinor: 0, poolId: null }],
    });
    const view = toCheckoutView(
      args({
        questions: [question(SHIRT, 'T-shirt size', SMALL), question(FOOD, 'Dietary needs', SMALL)],
        record: {
          ...args().record,
          orderAnswers: [
            {
              optionGroupId: SHIRT,
              question: 'T-shirt size',
              answer: 'Small',
              isSensitive: false,
              choiceIds: [SMALL],
              text: '',
            },
          ],
        },
      }),
    );

    expect(view.questions).toMatchObject([
      { name: 'T-shirt size', choiceIds: [SMALL], text: '' },
      { name: 'Dietary needs', choiceIds: [], text: '' },
    ]);
  });

  it('carries the order code and token once there is one', () => {
    const view = toCheckoutView(args({ order: { code: 'RF-4821', token: 'signed-token' } }));

    expect(view).toMatchObject({ orderCode: 'RF-4821', orderToken: 'signed-token' });
  });
});

describe('getting the tickets by SMS', () => {
  const proved = { phone: '+447400123456', phoneChannel: 'SMS', phoneVerifiedAt: NOW };

  it('offers it on an order with a payment, with the fee at home and abroad', () => {
    expect(toCheckoutView(args()).sms).toEqual({
      countries: ['NP', 'GB'],
      homeCountry: 'GB',
      feeAtHome: { amountMinor: 25, currency: 'GBP' },
      feeAbroad: { amountMinor: 40, currency: 'GBP' },
    });
  });

  it('does not offer it on a free order, which is email only', () => {
    expect(
      toCheckoutView(args({ record: { ...args().record, items: [line('a', 'Free entry', 0)] } }))
        .sms,
    ).toBeNull();
  });

  it('does not offer it where no gateway texts anyone', () => {
    expect(toCheckoutView(args({ smsCountries: [] })).sms).toBeNull();
  });

  it('adds the fee to the total once the number is proved, at home', () => {
    const without = toCheckoutView(args());
    const view = toCheckoutView(args({ record: { ...args().record, ...proved } }));

    expect(view.messageFee).toEqual({ amountMinor: 25, currency: 'GBP' });
    expect(view.total.amountMinor).toBe(without.total.amountMinor + 25);
  });

  it('charges the fee abroad for a number outside the event currency’s country', () => {
    const view = toCheckoutView(
      args({ record: { ...args().record, ...proved, phone: '+9779812345678' } }),
    );

    expect(view.messageFee.amountMinor).toBe(40);
  });

  it('charges nothing until the number is proved', () => {
    const view = toCheckoutView(
      args({ record: { ...args().record, ...proved, phoneVerifiedAt: null } }),
    );

    expect(view.messageFee.amountMinor).toBe(0);
  });
});
