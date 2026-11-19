import type { OrderTickets } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { render } from '../../test/render';

import { NeedHelp, YourOrder } from './order-details';

const money = (amountMinor: number) => ({ amountMinor, currency: 'GBP' as const });

/** An order as the API sends it to its buyer, with an override for what a test is about. */
function orderView(change: Partial<OrderTickets> = {}): OrderTickets {
  return {
    code: 'ML-7KQ2M9',
    status: 'PAID',
    firstName: 'Ada',
    email: 'ada@example.com',
    eventName: 'Riverside Festival 2027',
    eventSlug: 'riverside-festival-2027',
    startsAt: '2027-07-02T15:00:00.000Z',
    endsAt: '2027-07-04T22:00:00.000Z',
    timezone: 'Europe/London',
    venueName: 'Riverside Park',
    venueAddress: 'Harbourside',
    city: 'Bristol',
    coverImageUrl: null,
    organiserName: 'Riverside Events',
    paidWith: 'CARD',
    refundPolicy: 'Refunds up to 7 days before the event.',
    minimumAge: 18,
    total: money(24_430),
    items: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Weekend Pass',
        choices: [],
        quantity: 2,
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Festival T-Shirt',
        choices: ['Large'],
        quantity: 1,
      },
    ],
    invoice: null,
    isReady: true,
    tickets: [],
    ...change,
  };
}

/** Decision 867: the order as a receipt under the tickets, and where to go for help. */
describe('the order under the tickets', () => {
  it('reads as a receipt: code, what was bought, total, how paid and who sold it', async () => {
    const screen = await render(<YourOrder order={orderView()} />);
    const order = screen.getByRole('region', { name: 'Your order' });

    await expect.element(order.getByText('ML-7KQ2M9')).toBeVisible();
    await expect.element(order.getByText('2 × Weekend Pass')).toBeVisible();
    await expect.element(order.getByText('(Large)')).toBeVisible();
    await expect.element(order.getByText('£244.30')).toBeVisible();
    await expect.element(order.getByText('Card')).toBeVisible();
    await expect.element(order.getByText('Riverside Events')).toBeVisible();
    await expect.element(order.getByRole('button', { name: 'Copy order code' })).toBeVisible();
    await expect.element(order.getByText('Status')).not.toBeInTheDocument();
  });

  it('calls a free order free, says nothing of payment, and names a refund', async () => {
    const screen = await render(
      <YourOrder order={orderView({ total: money(0), paidWith: null, status: 'REFUNDED' })} />,
    );

    await expect.element(screen.getByText('Free')).toBeVisible();
    await expect.element(screen.getByText('Paid with')).not.toBeInTheDocument();
    await expect.element(screen.getByText('Refunded')).toBeVisible();
  });

  it('says it in Nepali on a Nepali page', async () => {
    const screen = await render(<YourOrder order={orderView({ paidWith: 'CASH' })} />, {
      language: 'ne',
    });

    await expect.element(screen.getByRole('region', { name: 'तपाईंको अर्डर' })).toBeVisible();
    await expect.element(screen.getByText('ढोकामा नगद')).toBeVisible();
  });

  it('sends a report linked to the order, with its token still in the fragment', async () => {
    window.location.hash = 'order-token';

    const screen = await render(<NeedHelp order={orderView()} />);

    await expect
      .element(screen.getByRole('link', { name: 'Report a problem' }))
      .toHaveAttribute('href', '/e/riverside-festival-2027/help?order=ML-7KQ2M9#order-token');
    await expect.element(screen.getByText('Refunds up to 7 days before the event.')).toBeVisible();
  });
});
