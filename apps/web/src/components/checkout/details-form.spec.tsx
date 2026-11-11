import { describe, expect, it, vi } from 'vitest';

import { checkoutView } from '../../../test/checkouts';
import { render } from '../../../test/render';

import { DetailsForm } from './details-form';

/** Every detail filled in, so the only thing left to say is about the age box. */
const filledIn = checkoutView({
  firstName: 'Ada',
  lastName: 'Byron',
  email: 'ada@example.com',
  phone: '07700 900123',
  addressLine1: '1 Clifton Road',
  city: 'Bristol',
  postcode: 'BS1 5TR',
  minimumAge: 18,
});

describe('the age box at checkout', () => {
  it('says what is wrong beside itself and takes focus, before anything is sent', async () => {
    const onSaved = vi.fn();
    // msw fails the test on any request no handler names, so a save that reached the API would.
    const screen = await render(
      <DetailsForm
        checkout={filledIn}
        isFree={false}
        token="checkout-token"
        onPromoRemoved={vi.fn()}
        onSaved={onSaved}
      />,
    );
    const box = screen.getByRole('checkbox', { name: /18 or over/ });

    await screen.getByRole('button', { name: 'Continue to payment' }).click();

    await expect.element(box).toHaveAttribute('aria-invalid', 'true');
    await expect
      .element(box)
      .toHaveAccessibleDescription('Confirm everyone is 18 or over to carry on.');
    await expect.element(box).toHaveFocus();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
