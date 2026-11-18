import { describe, expect, it, vi } from 'vitest';

import { render } from '../../../test/render';

import { BasketSummary, type BasketSummaryProps } from './basket-summary';

const BASKET: BasketSummaryProps = {
  place: 'panel',
  fromPrice: { amountMinor: 157_500, currency: 'NPR' },
  fromPaidPrice: null,
  count: 0,
  subtotal: 0,
  currency: 'NPR',
  hasAddOn: false,
  hasPricedChoice: false,
  isHolding: false,
  error: null,
  onContinue: () => undefined,
};

/** Decision 791: the ticket panel's footer and the phone's bar say the same, in their places. */
describe('the basket', () => {
  it('in the panel, gives the from price and waits for a choice', async () => {
    const screen = await render(<BasketSummary {...BASKET} />);

    await expect.element(screen.getByText(/^From Rs.1,575/)).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Choose tickets' })).toBeDisabled();
  });

  it('in the bar, points up to the tickets instead', async () => {
    const screen = await render(<BasketSummary {...BASKET} place="bar" />);

    await expect
      .element(screen.getByRole('link', { name: 'Get tickets' }))
      .toHaveAttribute('href', '#tickets');
  });

  it('once something is chosen, gives the all-in total and goes on', async () => {
    const onContinue = vi.fn();
    const screen = await render(
      <BasketSummary {...BASKET} count={2} subtotal={315_000} onContinue={onContinue} />,
    );

    await expect.element(screen.getByText('2 tickets · all fees included')).toBeVisible();
    await screen.getByRole('button', { name: 'Continue' }).click();
    expect(onContinue).toHaveBeenCalledOnce();
  });
});
