import type { CheckoutView } from '@mela/contracts';

/**
 * A checkout as the API sends it, for the storefront's and Mela's tests (doc 18's Phase 5, item 5), with an override for what a test is
 * about — the same bargain as `apps/api/test/support/payloads.ts`, and typed against the same
 * contract so a renamed field breaks the build here rather than at run time in a browser.
 */
const money = (amountMinor: number) => ({ amountMinor, currency: 'GBP' as const });

export function checkoutView(change: Partial<CheckoutView> = {}): CheckoutView {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    status: 'OPEN',
    eventSlug: 'riverside-festival',
    eventName: 'Riverside Festival',
    event: {
      startsAt: '2030-07-02T15:00:00.000Z',
      timezone: 'Europe/London',
      venueName: 'Riverside Park',
      city: 'Bristol',
      coverImageUrl: null,
    },
    expiresAt: '2030-07-01T12:15:00.000Z',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    sms: null,
    phoneChannel: null,
    isPhoneVerified: false,
    addressLine1: '',
    addressLine2: '',
    city: '',
    postcode: '',
    country: 'GB',
    ageConfirmed: false,
    minimumAge: null,
    lines: [
      {
        id: '22222222-2222-4222-8222-222222222222',
        ticketTypeId: '33333333-3333-4333-8333-333333333333',
        name: 'Weekend Pass',
        choices: [],
        answers: [],
        itemType: 'ADMISSION',
        attendees: [],
        quantity: 2,
        unitPrice: money(2_000),
        total: money(4_000),
      },
    ],
    questions: [],
    promoCode: null,
    discount: money(0),
    bookingFee: money(130),
    messageFee: money(0),
    total: money(4_130),
    orderCode: null,
    paymentProviders: ['STRIPE'],
    orderToken: null,
    ...change,
  };
}
