import { checkoutView } from '@mela/buyer-core/testing';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '../../../test/msw';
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

const PATCH = '*/v1/checkouts/:id';

describe('the details form', () => {
  it('keeps names for others and the billing address behind More options', async () => {
    const screen = await render(
      <DetailsForm
        checkout={checkoutView()}
        isFree={false}
        token="checkout-token"
        onPromoRemoved={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    const more = screen.getByRole('button', { name: 'More options' });

    await expect.element(more).toHaveAttribute('aria-expanded', 'false');
    await expect.element(screen.getByLabelText('Address', { exact: true })).not.toBeInTheDocument();

    await more.click();
    await screen.getByText('Add a billing address').click();
    await expect.element(screen.getByLabelText('Address', { exact: true })).toBeVisible();
    await screen.getByText('Someone else is going').click();
    await expect.element(screen.getByLabelText('Their name').first()).toBeVisible();
  });

  it('opens More options to show a problem hidden inside it', async () => {
    const onSaved = vi.fn();
    const screen = await render(
      <DetailsForm
        checkout={checkoutView({
          firstName: 'Ada',
          lastName: 'Byron',
          email: 'ada@example.com',
          addressLine1: '1 Clifton Road',
        })}
        isFree={false}
        token="checkout-token"
        onPromoRemoved={vi.fn()}
        onSaved={onSaved}
      />,
    );
    const more = screen.getByRole('button', { name: 'More options' });

    // A saved address comes back open; closing it hides the town it still lacks.
    await expect.element(more).toHaveAttribute('aria-expanded', 'true');
    await more.click();
    await screen.getByRole('button', { name: 'Continue to payment' }).click();

    await expect.element(more).toHaveAttribute('aria-expanded', 'true');
    await expect.element(screen.getByLabelText('Town or city')).toHaveFocus();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('keeps the phone number with the country chosen inside the field (decision 860)', async () => {
    const sent: unknown[] = [];

    server.use(
      http.patch(PATCH, async ({ request }) => {
        sent.push(await request.json());

        return HttpResponse.json(checkoutView());
      }),
    );

    const onSaved = vi.fn(() => Promise.resolve());
    const screen = await render(
      <DetailsForm
        checkout={checkoutView({ firstName: 'Ada', lastName: 'Byron', email: 'ada@example.com' })}
        isFree={false}
        token="checkout-token"
        onPromoRemoved={vi.fn()}
        onSaved={onSaved}
      />,
    );
    const country = screen.getByRole('combobox', { name: 'Country code' });

    await expect.element(country).toHaveValue('GB');
    await expect.element(screen.getByText('+44')).toBeVisible();
    await country.selectOptions('NP');
    await expect.element(screen.getByText('+977')).toBeVisible();
    await screen.getByLabelText('Phone (optional)').fill('9812345678');
    await screen.getByRole('button', { name: 'Continue to payment' }).click();

    await vi.waitFor(() => {
      expect(onSaved).toHaveBeenCalledOnce();
    });
    expect(sent[0]).toMatchObject({ phone: '9812345678', phoneCountry: 'NP' });
  });

  it('offers another go when the payment could not start, beside the button', async () => {
    const onRetryPayment = vi.fn(() => Promise.resolve());
    const screen = await render(
      <DetailsForm
        checkout={checkoutView()}
        isFree={false}
        paymentFailure={{
          message: "We couldn't start the payment. You haven't been charged.",
          canRetry: true,
          count: 1,
        }}
        token="checkout-token"
        onPromoRemoved={vi.fn()}
        onRetryPayment={onRetryPayment}
        onSaved={vi.fn()}
      />,
    );

    await screen.getByRole('button', { name: 'Try again' }).click();

    expect(onRetryPayment).toHaveBeenCalledOnce();
  });
});
