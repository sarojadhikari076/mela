import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';

import { render } from '../../../test/render';

import { WalletChoice } from './wallet-choice';

const TOTAL = 'Rs 1,575';

/** Nepal's wallets as a choice and one Pay button, in a real browser (decisions 437, 864). */
describe('WalletChoice', () => {
  it('chooses the first wallet already, and names it on the one Pay button', async () => {
    await render(
      <WalletChoice
        total={TOTAL}
        wallets={['KHALTI', 'ESEWA']}
        onChoose={() => Promise.resolve(true)}
      />,
    );

    await expect.element(page.getByRole('radio', { name: 'Khalti' })).toBeChecked();
    await expect.element(page.getByRole('radio', { name: 'eSewa' })).not.toBeChecked();
    await expect
      .element(page.getByRole('button', { name: `Pay ${TOTAL} with Khalti` }))
      .toBeVisible();
    expect(page.getByRole('button').elements()).toHaveLength(1);
  });

  it('says it in Nepali on a Nepali page (decision 440)', async () => {
    await render(
      <WalletChoice
        total={TOTAL}
        wallets={['KHALTI', 'ESEWA']}
        onChoose={() => Promise.resolve(true)}
      />,
      { language: 'ne' },
    );

    await page.getByText('eSewa', { exact: true }).click();

    await expect
      .element(page.getByRole('button', { name: `eSewa बाट ${TOTAL} तिर्नुहोस्` }))
      .toBeVisible();
  });

  it('starts only the wallet chosen, and holds the choice still while it does', async () => {
    const onChoose = vi.fn(() => new Promise<boolean>(() => undefined));

    await render(<WalletChoice total={TOTAL} wallets={['KHALTI', 'ESEWA']} onChoose={onChoose} />);
    await page.getByText('eSewa', { exact: true }).click();
    await page.getByRole('button', { name: `Pay ${TOTAL} with eSewa` }).click();

    expect(onChoose).toHaveBeenCalledExactlyOnceWith('ESEWA');
    await expect.element(page.getByRole('radio', { name: 'Khalti' })).toBeDisabled();
  });

  it('lets the buyer choose again when a wallet could not start', async () => {
    const onChoose = vi.fn(() => Promise.resolve(false));

    await render(<WalletChoice total={TOTAL} wallets={['KHALTI', 'ESEWA']} onChoose={onChoose} />);
    await page.getByRole('button', { name: /with Khalti/ }).click();

    await expect.element(page.getByRole('radio', { name: 'eSewa' })).toBeEnabled();
    await expect.element(page.getByRole('button', { name: /with Khalti/ })).toBeEnabled();
  });
});
