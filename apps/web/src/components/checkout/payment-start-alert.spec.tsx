import { describe, expect, it, vi } from 'vitest';

import { render } from '../../../test/render';

import { PaymentStartAlert } from './payment-start-alert';

const MESSAGE = "We couldn't start the payment. You haven't been charged.";
/** Noon in London, which a test browser's own zone may write differently, so only the shape is checked. */
const HELD_UNTIL = '2030-07-01T12:15:00.000Z';

/**
 * Decision 862. A payment that couldn't start is a state a buyer can reach but this suite can't
 * reach end to end with money on it (the seeded Stripe account is a stand-in), so each of its
 * shapes is held here.
 */
describe('a payment that could not start', () => {
  it('says nobody was charged, and offers another go', async () => {
    const onRetry = vi.fn(() => Promise.resolve());
    const screen = await render(
      <PaymentStartAlert
        failure={{ message: MESSAGE, canRetry: true, count: 1 }}
        heldUntil={HELD_UNTIL}
        onRetry={onRetry}
      />,
    );

    await expect.element(screen.getByRole('alert').getByText(MESSAGE)).toBeVisible();
    await expect.element(screen.getByText(/held until/)).not.toBeInTheDocument();

    await screen.getByRole('button', { name: 'Try again' }).click();

    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('says how long the tickets stay held after a second failure in a row', async () => {
    const screen = await render(
      <PaymentStartAlert
        failure={{ message: MESSAGE, canRetry: true, count: 2 }}
        heldUntil={HELD_UNTIL}
        onRetry={() => Promise.resolve()}
      />,
    );

    await expect
      .element(screen.getByText(/^Your tickets are held until \d{2}:\d{2}\.$/))
      .toBeVisible();
  });

  it('offers no retry for a refusal that pressing again would only repeat', async () => {
    const screen = await render(
      <PaymentStartAlert
        failure={{ message: 'Those tickets have just sold out.', canRetry: false, count: 1 }}
        heldUntil={HELD_UNTIL}
        onRetry={() => Promise.resolve()}
      />,
    );

    await expect.element(screen.getByRole('alert').getByText(/sold out/)).toBeVisible();
    await expect.element(screen.getByRole('button')).not.toBeInTheDocument();
  });

  it('says it in Nepali on a Nepali page, with Nepali digits', async () => {
    const screen = await render(
      <PaymentStartAlert
        failure={{ message: 'भुक्तानी सुरु हुन सकेन।', canRetry: true, count: 2 }}
        heldUntil={HELD_UNTIL}
        onRetry={() => Promise.resolve()}
      />,
      { language: 'ne' },
    );

    await expect
      .element(screen.getByRole('button', { name: 'फेरि प्रयास गर्नुहोस्' }))
      .toBeVisible();
    await expect.element(screen.getByText(/^तपाईंको टिकट [०-९]{2}:[०-९]{2} सम्म/)).toBeVisible();
  });
});
