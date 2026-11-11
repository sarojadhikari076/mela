import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { render } from '../../../test/render';

import { PayButton } from './pay-button';

/**
 * The one button that moves money, in a real browser.
 *
 * **Why it cannot be covered end to end.** The seed connects the organiser to
 * `acct_seeded_riverside`, which is not a Stripe account, so `createPayment` is refused and the
 * checkout never reaches the payment step — a 409 `PAYMENTS_UNAVAILABLE`. Until a real Connect
 * test account is attached to the seeded organisation (doc 17), this is the only place the button
 * can be seen at all, which is why its promises are asserted here rather than taken on trust.
 */
const TOTAL = '£240.00';

/**
 * `page.screenshot` resolves its path against this file's own directory, so the images go up to
 * the app's `.vitest/`, which `.gitignore` already covers. Nothing here asserts on them: they are
 * for a person to look at, because this button cannot be reached in a browser any other way.
 */
function shot(name: string) {
  return page.screenshot({ path: `../../../.vitest/pay-button/${name}.png` });
}

describe('the pay button', () => {
  it('says one thing at a time, however many states are mounted', async () => {
    const screen = await render(
      <PayButton hasFailed={false} isPaying={false} isReady total={TOTAL} />,
    );
    const button = screen.getByRole('button');

    // All three labels are in the DOM so the width cannot change; only one may reach the name.
    await expect.element(button).toHaveAccessibleName(`Pay ${TOTAL}`);

    await screen.rerender(<PayButton hasFailed={false} isPaying isReady total={TOTAL} />);
    await expect.element(button).toHaveAccessibleName(`Paying ${TOTAL}`);

    await screen.rerender(<PayButton hasFailed isPaying={false} isReady total={TOTAL} />);
    await expect.element(button).toHaveAccessibleName('Try again');
  });

  it('never changes width while it works, which is the whole point of the stacks', async () => {
    const screen = await render(
      <PayButton hasFailed={false} isPaying={false} isReady total={TOTAL} />,
    );
    const button = screen.getByRole('button').element();
    const ready = button.getBoundingClientRect().width;

    await screen.rerender(<PayButton hasFailed={false} isPaying isReady total={TOTAL} />);
    expect(button.getBoundingClientRect().width).toBe(ready);

    await screen.rerender(<PayButton hasFailed isPaying={false} isReady total={TOTAL} />);
    expect(button.getBoundingClientRect().width).toBe(ready);
  });

  it('is photographed in all three states', async () => {
    const screen = await render(
      <PayButton hasFailed={false} isPaying={false} isReady total={TOTAL} />,
    );

    await shot('1-ready');
    await screen.rerender(<PayButton hasFailed={false} isPaying isReady total={TOTAL} />);
    await shot('2-working');
    await screen.rerender(<PayButton hasFailed isPaying={false} isReady total={TOTAL} />);
    await shot('3-refused');

    expect(screen.getByRole('button')).toBeTruthy();
  });
});
