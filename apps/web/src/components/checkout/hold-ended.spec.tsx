import type { CheckoutLineInput } from '@mela/contracts';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';

import { checkoutView } from '../../../test/checkouts';
import { server } from '../../../test/msw';
import { render } from '../../../test/render';

import { HoldEnded, savedLinesFor } from './hold-ended';

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));

// The sheet moves between pages, and a component test has no app router to move with.
vi.mock('../../i18n/navigation', () => ({ useRouter: () => router }));

const CHECKOUTS = '*/v1/checkouts';
const NEW_ID = '44444444-4444-4444-8444-444444444444';
const LINES: CheckoutLineInput[] = [
  {
    ticketTypeId: '33333333-3333-4333-8333-333333333333',
    quantity: 2,
    choiceIds: [],
    textAnswers: [],
  },
];

const ended = checkoutView({
  status: 'EXPIRED',
  firstName: 'Ada',
  lastName: 'Byron',
  email: 'ada@example.com',
});

afterEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
});

/**
 * Decision 865. A hold that runs out is fifteen real minutes end to end, so its sheet is held
 * here: the same basket is asked for again under one key, the details come with it, and a refusal
 * is said rather than swallowed.
 */
describe('a hold that ended', () => {
  it('holds the same basket again under one key, even when the first reply is lost', async () => {
    const sent: { clientKey: string; lines: unknown }[] = [];
    const saved: unknown[] = [];

    server.use(
      http.post(
        CHECKOUTS,
        async ({ request }) => {
          sent.push((await request.json()) as { clientKey: string; lines: unknown });

          return HttpResponse.error();
        },
        { once: true },
      ),
      http.post(CHECKOUTS, async ({ request }) => {
        sent.push((await request.json()) as { clientKey: string; lines: unknown });

        return HttpResponse.json({ ...checkoutView({ id: NEW_ID }), token: 'new-token' });
      }),
      http.patch(`${CHECKOUTS}/:id`, async ({ request, params }) => {
        saved.push({ id: params.id, token: request.headers.get('x-checkout-token') });
        saved.push(await request.json());

        return HttpResponse.json(checkoutView({ id: NEW_ID }));
      }),
    );

    await render(<HoldEnded checkout={ended} lines={LINES} />);
    await expect.element(page.getByRole('alertdialog', { name: 'Your hold ended' })).toBeVisible();

    await page.getByRole('button', { name: 'Hold them again' }).click();
    await expect
      .element(page.getByRole('alert').getByText(/couldn't reach the server/))
      .toBeVisible();
    await page.getByRole('button', { name: 'Hold them again' }).click();

    await vi.waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith(`/e/riverside-festival/checkout/${NEW_ID}`);
    });
    expect(sent).toHaveLength(2);
    expect(sent[0]?.clientKey).toBe(sent[1]?.clientKey);
    expect(sent[1]?.lines).toEqual(LINES);
    expect(saved[0]).toEqual({ id: NEW_ID, token: 'new-token' });
    expect(saved[1]).toMatchObject({ firstName: 'Ada', email: 'ada@example.com', attendees: [] });
    expect(savedLinesFor(NEW_ID)).toEqual(LINES);
  });

  it('says so when the tickets have gone, and stays put', async () => {
    server.use(
      http.post(CHECKOUTS, () =>
        HttpResponse.json(
          {
            status: 409,
            title: 'Those tickets are no longer available',
            detail: 'Those tickets are no longer available',
            code: 'TICKETS_UNAVAILABLE',
          },
          { status: 409 },
        ),
      ),
    );

    await render(<HoldEnded checkout={ended} lines={LINES} />);
    await page.getByRole('button', { name: 'Hold them again' }).click();

    await expect.element(page.getByRole('alert').getByText(/no longer available/)).toBeVisible();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('goes back to the event when the buyer would rather', async () => {
    await render(<HoldEnded checkout={ended} lines={LINES} />);
    await page.getByRole('button', { name: 'Back to event' }).click();

    await vi.waitFor(() => {
      expect(router.push).toHaveBeenCalledWith('/e/riverside-festival');
    });
  });

  it('reads only a basket the API would take back', () => {
    sessionStorage.setItem('checkout:abc:lines', JSON.stringify([{ ticketTypeId: 'nope' }]));

    expect(savedLinesFor('abc')).toBeNull();
    expect(savedLinesFor('missing')).toBeNull();
  });
});
