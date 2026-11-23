import { checkoutView } from '@mela/buyer-core/testing';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '../../../test/msw';
import { render } from '../../../test/render';

import { PromoField } from './promo-field';

/**
 * Doc 18's Phase 5, item 5. The msw half: a component whose every state is a server answer.
 *
 * **Why this one.** A promo code is the shortest path in the storefront between a buyer and a
 * refusal, and the refusals are the point — a code for another event, an expired one, one already
 * used, a server that does not answer. e2e can reach the happy path by seeding a code; it reaches
 * "the API said no, in these words" only by seeding each kind of no, and `promo-codes.test.ts`
 * already proves the server says them. What nothing proved is that the buyer is shown **the
 * server's message and not a generic one** — a code refused because the event is wrong should not
 * read "something went wrong".
 *
 * The endpoint is `/v1/checkouts/:id/promo-code`, and the worker is strict: a request no handler
 * names fails the test (`test/setup.ts`), so a component that asked for something unexpected
 * cannot pass quietly.
 */
const PROMO = '*/v1/checkouts/:id/promo-code';
const TOKEN = 'checkout-token';

/** The problem body the API sends, in RFC 9457 shape. `detail` is what a buyer should read. */
const refusal = (detail: string, code: string, status = 422) =>
  HttpResponse.json(
    { type: 'about:blank', title: 'Unprocessable Entity', status, detail, code },
    { status },
  );

describe('the promo code field', () => {
  it('stays out of the way until a buyer wants it', async () => {
    const screen = await render(
      <PromoField checkout={checkoutView()} token={TOKEN} onChange={vi.fn()} />,
    );

    await expect.element(screen.getByRole('button', { name: 'Add a promo code' })).toBeVisible();
    expect(screen.container.querySelector('input')).toBeNull();
  });

  it('opens a field to type into', async () => {
    const screen = await render(
      <PromoField checkout={checkoutView()} token={TOKEN} onChange={vi.fn()} />,
    );

    await screen.getByRole('button', { name: 'Add a promo code' }).click();

    await expect.element(screen.getByLabelText('Promo code')).toBeVisible();
  });

  it('will not apply an empty code', async () => {
    const screen = await render(
      <PromoField checkout={checkoutView()} token={TOKEN} onChange={vi.fn()} />,
    );

    await screen.getByRole('button', { name: 'Add a promo code' }).click();

    await expect.element(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();

    await screen.getByLabelText('Promo code').fill('EARLYBIRD');

    await expect.element(screen.getByRole('button', { name: 'Apply' })).toBeEnabled();
  });

  it('sends the code with the checkout token, and hands back what the server says', async () => {
    const sent: { code?: string; token: string | null }[] = [];

    server.use(
      http.post(PROMO, async ({ request }) => {
        const body = (await request.json()) as { code?: string };

        sent.push({ code: body.code, token: request.headers.get('x-checkout-token') });

        return HttpResponse.json(
          checkoutView({ promoCode: 'EARLYBIRD', discount: { amountMinor: 400, currency: 'GBP' } }),
        );
      }),
    );

    const onChange = vi.fn().mockResolvedValue(undefined);
    const screen = await render(
      <PromoField checkout={checkoutView()} token={TOKEN} onChange={onChange} />,
    );

    await screen.getByRole('button', { name: 'Add a promo code' }).click();
    await screen.getByLabelText('Promo code').fill('EARLYBIRD');
    await screen.getByRole('button', { name: 'Apply' }).click();

    await vi.waitFor(() => {
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    expect(sent).toEqual([{ code: 'EARLYBIRD', token: TOKEN }]);
    expect(onChange.mock.calls[0]?.[0]).toMatchObject({ promoCode: 'EARLYBIRD' });
  });

  describe('when the server refuses it', () => {
    it('shows the reason the server gave, not a reason of its own', async () => {
      server.use(
        http.post(PROMO, () => refusal('That code is for a different event.', 'PROMO_WRONG_EVENT')),
      );

      const screen = await render(
        <PromoField checkout={checkoutView()} token={TOKEN} onChange={vi.fn()} />,
      );

      await screen.getByRole('button', { name: 'Add a promo code' }).click();
      await screen.getByLabelText('Promo code').fill('WRONGEVENT');
      await screen.getByRole('button', { name: 'Apply' }).click();

      await expect
        .element(screen.getByText('That code is for a different event.'))
        .toBeInTheDocument();
    });

    it('keeps what the buyer typed, so they can correct it', async () => {
      server.use(http.post(PROMO, () => refusal('That code has expired.', 'PROMO_EXPIRED')));

      const screen = await render(
        <PromoField checkout={checkoutView()} token={TOKEN} onChange={vi.fn()} />,
      );

      await screen.getByRole('button', { name: 'Add a promo code' }).click();
      await screen.getByLabelText('Promo code').fill('LASTYEAR');
      await screen.getByRole('button', { name: 'Apply' }).click();

      await expect.element(screen.getByText('That code has expired.')).toBeInTheDocument();
      await expect.element(screen.getByLabelText('Promo code')).toHaveValue('LASTYEAR');
    });

    it('clears the refusal as soon as the buyer types again', async () => {
      server.use(http.post(PROMO, () => refusal('That code has expired.', 'PROMO_EXPIRED')));

      const screen = await render(
        <PromoField checkout={checkoutView()} token={TOKEN} onChange={vi.fn()} />,
      );

      await screen.getByRole('button', { name: 'Add a promo code' }).click();
      await screen.getByLabelText('Promo code').fill('LASTYEAR');
      await screen.getByRole('button', { name: 'Apply' }).click();

      await expect.element(screen.getByText('That code has expired.')).toBeInTheDocument();

      await screen.getByLabelText('Promo code').fill('THISYEAR');

      await vi.waitFor(() => {
        expect(screen.container.textContent).not.toContain('That code has expired.');
      });
    });

    /** A buyer who cannot reach us must be told to try again, not told their code is wrong. */
    it('says the server could not be reached when it could not', async () => {
      server.use(http.post(PROMO, () => HttpResponse.error()));

      const screen = await render(
        <PromoField checkout={checkoutView()} token={TOKEN} onChange={vi.fn()} />,
      );

      await screen.getByRole('button', { name: 'Add a promo code' }).click();
      await screen.getByLabelText('Promo code').fill('EARLYBIRD');
      await screen.getByRole('button', { name: 'Apply' }).click();

      await expect
        .element(screen.getByText("We couldn't reach the server. Try that again."))
        .toBeInTheDocument();
    });
  });

  describe('once a code is applied', () => {
    const applied = checkoutView({ promoCode: 'EARLYBIRD' });

    it('shows it, with a way to take it off that names it', async () => {
      const screen = await render(
        <PromoField checkout={applied} token={TOKEN} onChange={vi.fn()} />,
      );

      await expect.element(screen.getByText('EARLYBIRD')).toBeVisible();
      await expect.element(screen.getByRole('button', { name: 'Remove EARLYBIRD' })).toBeVisible();
    });

    it('takes it off, and hands back the checkout without it', async () => {
      let removed = false;

      server.use(
        http.delete(PROMO, ({ request }) => {
          removed = request.headers.get('x-checkout-token') === TOKEN;

          return HttpResponse.json(checkoutView({ promoCode: null }));
        }),
      );

      const onChange = vi.fn().mockResolvedValue(undefined);
      const screen = await render(
        <PromoField checkout={applied} token={TOKEN} onChange={onChange} />,
      );

      await screen.getByRole('button', { name: 'Remove EARLYBIRD' }).click();

      await vi.waitFor(() => {
        expect(onChange).toHaveBeenCalledTimes(1);
      });

      expect(removed).toBe(true);
      expect(onChange.mock.calls[0]?.[0]).toMatchObject({ promoCode: null });
    });
  });
});
