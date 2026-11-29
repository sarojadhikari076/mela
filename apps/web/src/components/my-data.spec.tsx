import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '../../test/msw';
import { render } from '../../test/render';

import { MyData } from './my-data';

const REQUEST = '*/v1/buyer-data';
const EXPORT = '*/v1/buyer-data/export';
const ERASE = '*/v1/buyer-data/erasure';
const HELD = {
  email: 'ada@example.com',
  phone: null,
  requestedAt: '2026-11-19T10:00:00.000Z',
  account: null,
  orders: [],
  reports: [],
  complaints: [],
  bookings: [],
  givenGifts: [],
  vendorInterest: [],
  occasions: [],
};

/** Every code asked for, by purpose, so a test can prove which half asked for which. */
function codesAskedFor() {
  const purposes: string[] = [];

  server.use(
    http.post(REQUEST, async ({ request }) => {
      purposes.push(((await request.json()) as { purpose: string }).purpose);

      return new HttpResponse(null, { status: 202 });
    }),
    http.post(EXPORT, () => HttpResponse.json(HELD)),
  );

  return purposes;
}

async function openWithCode() {
  const screen = await render(<MyData />);

  await screen.getByLabelText('Email address').fill('ada@example.com');
  await screen.getByRole('button', { name: 'Email me a code' }).click();
  await screen.getByLabelText('Your code').fill('ABC123');
  await expect.element(screen.getByRole('heading', { name: 'Download a copy' })).toBeVisible();

  return screen;
}

/** Decision 869: prove the contact once, then choose; deleting asks for a code of its own. */
describe('Your data', () => {
  it('opens on one code, then offers a copy and deletion side by side', async () => {
    const purposes = codesAskedFor();
    const screen = await openWithCode();

    await expect.element(screen.getByRole('heading', { name: 'Delete my data' })).toBeVisible();
    await screen.getByRole('button', { name: 'Download' }).click();
    await expect.element(screen.getByRole('paragraph').getByText(/^Downloaded/)).toBeVisible();
    expect(purposes).toEqual(['access']);
  });

  it('asks for an erasure code before anything is deleted, and erases with it', async () => {
    const purposes = codesAskedFor();
    const erased: unknown[] = [];

    server.use(
      http.post(ERASE, async ({ request }) => {
        erased.push(await request.json());

        return HttpResponse.json({
          erasedAt: '2026-11-19T10:05:00.000Z',
          orders: 2,
          tickets: 3,
          answers: 1,
          checkouts: 2,
          reports: 0,
          bookings: 0,
          gifts: 0,
          account: 'none',
        });
      }),
    );

    const screen = await openWithCode();

    await screen.getByRole('button', { name: 'Delete my data' }).click();

    const sheet = screen.getByRole('alertdialog', { name: 'Delete your data?' });

    await expect.element(sheet.getByText(/a code of its own/)).toBeVisible();
    await expect.element(sheet.getByRole('button', { name: 'Delete my data' })).toBeDisabled();
    // The erasure code is asked for as the sheet opens, and may land a moment after it shows.
    await expect.poll(() => purposes).toEqual(['access', 'erasure']);

    await sheet.getByLabelText('Your code').fill('XYZ789');

    const confirm = sheet.getByRole('button', { name: 'Delete my data' });

    // Enabled first: a press while the code is still landing can miss under load (doc 11).
    await expect.element(confirm).toBeEnabled();
    await confirm.click();

    await expect.element(screen.getByRole('heading', { name: 'You’ve been erased' })).toBeVisible();
    expect(erased).toEqual([{ email: 'ada@example.com', code: 'XYZ789' }]);
  });
});
