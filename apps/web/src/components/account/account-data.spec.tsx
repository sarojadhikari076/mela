import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '../../../test/msw';
import { render } from '../../../test/render';

import { YourData } from './account-data';

const CODE = '*/v1/account/deletion/code';
const DELETE = '*/v1/account/deletion';
const SIGNS_IN_WITH = {
  id: null,
  kind: 'EMAIL' as const,
  value: 'ada@example.com',
  provedAt: '2026-11-01T10:00:00.000Z',
};
const DELETED = {
  erasedAt: '2026-11-23T16:00:00.000Z',
  orders: 2,
  tickets: 3,
  answers: 0,
  checkouts: 0,
  reports: 0,
  bookings: 0,
  gifts: 0,
};

async function openSheet() {
  const onDeleted = vi.fn();
  const screen = await render(<YourData signsInWith={SIGNS_IN_WITH} onDeleted={onDeleted} />);

  await screen.getByRole('button', { name: 'Delete your account' }).click();

  return { screen, onDeleted };
}

/** Decision 1048 on the storefront: closing an account asks a code of its own, sent as it opens. */
describe('deleting the account', () => {
  it('sends the code as the question opens, and deletes once it is typed', async () => {
    const sent: unknown[] = [];

    server.use(
      http.post(CODE, () => new HttpResponse(null, { status: 202 })),
      http.post(DELETE, async ({ request }) => {
        sent.push(await request.json());

        return HttpResponse.json(DELETED);
      }),
    );

    const { screen, onDeleted } = await openSheet();
    const confirm = screen.getByRole('button', { name: 'Delete my account' });

    await expect.element(screen.getByText('ada@example.com')).toBeVisible();
    await expect.element(confirm).toBeDisabled();
    await screen.getByLabelText('Code').fill('abc123');
    await confirm.click();

    await expect.poll(() => onDeleted.mock.calls).toEqual([[DELETED]]);
    expect(sent).toEqual([{ code: 'ABC123' }]);
  });

  it("refuses a team's account before any code, and offers nothing to type", async () => {
    server.use(
      http.post(CODE, () =>
        HttpResponse.json(
          {
            status: 409,
            code: 'ACCOUNT_ON_A_TEAM',
            title:
              'This account is on an organiser’s team, so delete it from Mela Business or the dashboard',
            detail:
              'This account is on an organiser’s team, so delete it from Mela Business or the dashboard',
          },
          { status: 409 },
        ),
      ),
    );

    const { screen } = await openSheet();

    await expect.element(screen.getByText(/on an organiser’s team/)).toBeVisible();
    await expect.element(screen.getByLabelText('Code')).not.toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'Delete my account' })).toBeDisabled();
  });
});
