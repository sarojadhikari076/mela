import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '../../test/msw';
import { render } from '../../test/render';

import { FindTickets } from './find-tickets';

const REQUEST = '*/v1/ticket-lookups';
const VERIFY = '*/v1/ticket-lookups/verify';
const ORDER = {
  code: 'ML-7KQ2M9',
  status: 'PAID' as const,
  eventName: 'Moonlight Jazz Night',
  startsAt: '2027-03-12T19:30:00.000Z',
  timezone: 'Europe/London',
  venueName: 'The Assembly Rooms',
  city: 'Bath',
  token: 'order-token',
};

async function askForCode() {
  const screen = await render(<FindTickets />);

  await screen.getByLabelText('Email', { exact: true }).fill('ada@example.com');
  await screen.getByRole('button', { name: 'Email me a code' }).click();
  await expect.element(screen.getByText(/If ada@example\.com has bought tickets/)).toBeVisible();

  return screen;
}

/** Decision 868: six slots that send the code once filled, and another code after thirty seconds. */
describe('Find my tickets', () => {
  it('sends the code as the last slot fills, in capitals, and lists what it opens', async () => {
    const sent: unknown[] = [];

    server.use(
      http.post(REQUEST, () => new HttpResponse(null, { status: 202 })),
      http.post(VERIFY, async ({ request }) => {
        sent.push(await request.json());

        return HttpResponse.json({ orders: [ORDER] });
      }),
    );

    const screen = await askForCode();

    await screen.getByLabelText('Code').fill('abc123');

    await expect.element(screen.getByRole('heading', { name: 'Your orders' })).toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: /Moonlight Jazz Night/ }))
      .toHaveAttribute('href', '/orders/ML-7KQ2M9#order-token');
    expect(sent).toEqual([{ email: 'ada@example.com', code: 'ABC123' }]);
  });

  it('says a refused code is refused, and waits thirty seconds before another', async () => {
    server.use(
      http.post(REQUEST, () => new HttpResponse(null, { status: 202 })),
      http.post(VERIFY, () =>
        HttpResponse.json(
          { status: 422, detail: 'That code didn’t work', code: 'LOOKUP_CODE_NOT_VALID' },
          { status: 422 },
        ),
      ),
    );

    const screen = await askForCode();

    await expect
      .element(screen.getByRole('button', { name: /^Resend code in \d+s$/ }))
      .toBeDisabled();
    await screen.getByLabelText('Code').fill('AAAAAA');
    await expect.element(screen.getByRole('alert')).toBeVisible();
    await expect.element(screen.getByText('That code didn’t work')).toBeVisible();
  });

  it('sends a second code pasted over a refused one', async () => {
    const codes: string[] = [];

    server.use(
      http.post(REQUEST, () => new HttpResponse(null, { status: 202 })),
      http.post(VERIFY, async ({ request }) => {
        const { code } = (await request.json()) as { code: string };

        codes.push(code);

        return code === 'GOOD12'
          ? HttpResponse.json({ orders: [ORDER] })
          : HttpResponse.json(
              { status: 422, detail: 'That code didn’t work', code: 'LOOKUP_CODE_NOT_VALID' },
              { status: 422 },
            );
      }),
    );

    const screen = await askForCode();

    await screen.getByLabelText('Code').fill('AAAAAA');
    await expect.element(screen.getByText('That code didn’t work')).toBeVisible();
    await screen.getByLabelText('Code').fill('GOOD12');

    await expect.element(screen.getByRole('heading', { name: 'Your orders' })).toBeVisible();
    expect(codes).toEqual(['AAAAAA', 'GOOD12']);
  });

  it('says plainly when nothing was found, and offers another go', async () => {
    server.use(
      http.post(REQUEST, () => new HttpResponse(null, { status: 202 })),
      http.post(VERIFY, () => HttpResponse.json({ orders: [] })),
    );

    const screen = await askForCode();

    await screen.getByLabelText('Code').fill('ABC123');

    await expect.element(screen.getByText('No tickets for that email')).toBeVisible();
    await screen.getByRole('button', { name: 'Try another' }).click();
    await expect.element(screen.getByLabelText('Email', { exact: true })).toBeVisible();
  });
});
