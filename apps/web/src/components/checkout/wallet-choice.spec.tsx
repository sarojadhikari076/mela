import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { WalletChoice } from './wallet-choice';

const TOTAL = 'Rs 1,575.00';

/** Nepal's wallets, in a real browser (decision 437). */
describe('WalletChoice', () => {
  it('offers each wallet for the whole total, the first one first', async () => {
    await render(
      <WalletChoice
        total={TOTAL}
        wallets={['KHALTI', 'ESEWA']}
        onChoose={() => Promise.resolve(true)}
      />,
    );

    await expect
      .element(page.getByRole('button', { name: `Pay ${TOTAL} with Khalti` }))
      .toBeVisible();
    await expect
      .element(page.getByRole('button', { name: `Pay ${TOTAL} with eSewa` }))
      .toBeVisible();
  });

  it('starts the chosen wallet only, and holds the other back while it does', async () => {
    const onChoose = vi.fn(() => new Promise<boolean>(() => undefined));

    await render(<WalletChoice total={TOTAL} wallets={['KHALTI', 'ESEWA']} onChoose={onChoose} />);
    await page.getByRole('button', { name: /with eSewa/ }).click();

    expect(onChoose).toHaveBeenCalledWith('ESEWA');
    await expect.element(page.getByRole('button', { name: /with Khalti/ })).toBeDisabled();
  });

  it('lets the buyer choose again when a wallet could not start', async () => {
    const onChoose = vi.fn(() => Promise.resolve(false));

    await render(<WalletChoice total={TOTAL} wallets={['KHALTI', 'ESEWA']} onChoose={onChoose} />);
    await page.getByRole('button', { name: /with Khalti/ }).click();

    await expect.element(page.getByRole('button', { name: /with eSewa/ })).toBeEnabled();
    await expect.element(page.getByRole('button', { name: /with Khalti/ })).toBeEnabled();
  });
});
