import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '../../../test/msw';
import { render } from '../../../test/render';

import { FunctionForm, type FunctionDetails } from './function-form';

const PUJA: FunctionDetails = {
  kind: 'PUJA',
  title: 'Satyanarayan puja',
  date: null,
  setting: 'UNDECIDED',
  place: null,
  guestEstimate: 80,
  budgetMinor: null,
};

const NO_PLACES = { provinces: [], districts: [], localLevels: [] };

/** Decision 1113 on the storefront: the budget is the money's, hidden from a co-host without it. */
describe('changing a function’s details', () => {
  it('shows the budget only to a member who may see the money, and sends the rest', async () => {
    server.use(http.get('*/v1/places', () => HttpResponse.json(NO_PLACES)));

    const onSubmit = vi.fn(() => Promise.resolve(null));
    const screen = await render(
      <FunctionForm
        initial={PUJA}
        isKindFixed
        seesMoney={false}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );

    await expect.element(screen.getByLabelText('Guests, roughly')).toBeVisible();
    expect(screen.getByLabelText('Budget, in lakh').query()).toBeNull();

    await screen.getByRole('button', { name: 'Save' }).click();

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Satyanarayan puja', guestEstimate: 80 }),
    );
  });
});
