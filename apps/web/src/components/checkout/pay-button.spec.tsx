import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';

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

  it('carries a field sized to the button, and shows it to nobody who is listening', async () => {
    const screen = await render(
      <PayButton hasFailed={false} isPaying={false} isReady total={TOTAL} />,
    );
    const button = screen.getByRole('button').element();
    const canvas = button.querySelector('canvas');

    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');

    // The canvas has to match the button it lies in, or the stubs settle onto the wrong floor.
    const box = button.getBoundingClientRect();
    const field = canvas?.getBoundingClientRect();

    expect(field?.width).toBeCloseTo(box.width, 0);
    expect(field?.height).toBeCloseTo(box.height, 0);
    expect(canvas?.width).toBeGreaterThan(0);
  });

  it('draws something on its floor rather than leaving the canvas empty', async () => {
    const screen = await render(
      <PayButton hasFailed={false} isPaying={false} isReady total={TOTAL} />,
    );
    const canvas = screen.getByRole('button').element().querySelector('canvas');
    const context = canvas?.getContext('2d');
    const box = canvas?.getBoundingClientRect();

    expect(context).not.toBeNull();

    // The bottom strip is where the stubs lie at rest. Some pixel in it has to be lit.
    const strip = context?.getImageData(0, (canvas?.height ?? 0) - 20, canvas?.width ?? 0, 18);
    const lit = [...(strip?.data ?? [])].filter((_, n) => n % 4 === 3).some((alpha) => alpha > 0);

    // The floor is a share of the button's height, so this holds at any size it is given.
    expect(box?.height).toBeGreaterThan(36);
    expect(lit).toBe(true);
  });

  it('is photographed in all three states', async () => {
    const screen = await render(
      <PayButton hasFailed={false} isPaying={false} isReady total={TOTAL} />,
    );

    await shot('1-rest');
    await screen.rerender(<PayButton hasFailed={false} isPaying isReady total={TOTAL} />);
    await new Promise((done) => setTimeout(done, 900));
    await shot('2-tornado');
    await screen.rerender(<PayButton hasFailed isPaying={false} isReady total={TOTAL} />);
    await new Promise((done) => setTimeout(done, 900));
    await shot('3-refused');

    expect(screen.getByRole('button')).toBeTruthy();
  });
});
