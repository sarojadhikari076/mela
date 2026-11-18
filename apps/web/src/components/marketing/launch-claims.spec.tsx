import { LAUNCH_CAPABILITIES } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { render } from '../../../test/render';
import { claimsOf } from '../../lib/claims';

import { CheckoutVisual } from './checkout-visuals';
import { PayStrip } from './overview-sections';

const launch = claimsOf(LAUNCH_CAPABILITIES);
const live = claimsOf({
  ...LAUNCH_CAPABILITIES,
  providers: LAUNCH_CAPABILITIES.providers.map((provider) => ({ ...provider, live: true })),
  payoutsInNpr: true,
});

/**
 * Decision 780: a page claims only what production does. Until a wallet takes real rupees, the
 * hero's figure and the pay strip name cards, and the wallets only in the strip's Coming soon line.
 */
describe('the organiser pages at launch', () => {
  it('draw checkout paying by card, with no wallet in sight', async () => {
    const screen = await render(<CheckoutVisual wallets={launch.wallets} />);
    const figure = screen.getByRole('figure').element();

    expect(figure.textContent).toContain('Asha Gurung Live in Sydney');
    expect(figure.textContent).not.toMatch(/Khalti|eSewa/);
  });

  it('list the wallets in the pay strip only as coming soon', async () => {
    const screen = await render(<PayStrip claims={launch} />);
    // The first list is how buyers pay; the second, the currencies.
    const methods = [
      ...(screen.container.querySelector('ul')?.querySelectorAll('li.chip') ?? []),
    ].map((chip) => chip.textContent);

    expect(methods).toEqual(['Cards', 'Apple Pay', 'Google Pay', 'Cash at the door']);
    expect(screen.container.textContent).toContain('Coming soon: Khalti · eSewa');
  });

  it('name the wallets as methods once they take real rupees', async () => {
    const screen = await render(<PayStrip claims={live} />);

    expect(screen.container.textContent).not.toContain('Coming soon');
    expect(screen.container.textContent).toContain('Khalti');
  });
});
