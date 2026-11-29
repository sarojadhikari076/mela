import { describe, expect, it, vi } from 'vitest';

import { render } from '../../test/render';

import { CodeForm } from './contact-code';

const LABELS = {
  lead: 'We texted a code to 9841000001.',
  code: 'Code',
  submit: 'Sign in',
  backEmail: 'Use another address',
  backPhone: 'Use another number',
};

function renderForm(verify: (code: string) => Promise<string | null>) {
  return render(
    <CodeForm
      isTexted
      contact={{ phone: '9841000001', country: 'NP' }}
      labels={LABELS}
      requestCode={() => Promise.resolve(null)}
      verify={verify}
      onBack={() => undefined}
    />,
  );
}

/**
 * A code signs in once. Next.js keeps a route's state when it is left, so a sign-in page that
 * signed someone in can be shown again with its six slots still full: pressing on must not send
 * the spent code, which the server refuses as expired and the person reads as a failure.
 */
describe('CodeForm', () => {
  it('never sends a code again once it has signed in', async () => {
    const verify = vi.fn(() => Promise.resolve(null));
    const screen = await renderForm(verify);

    await screen.getByLabelText('Code').fill('123456');
    await expect.poll(() => verify.mock.calls.length).toBe(1);

    // Still waiting on the page it is leaving for: neither the slots nor the button take another.
    await expect
      .element(screen.getByRole('button', { name: /^Sign in/ }))
      .toHaveAttribute('aria-disabled', 'true');
    await expect.element(screen.getByLabelText('Code')).toBeDisabled();
    expect(verify).toHaveBeenCalledTimes(1);
  });

  it('takes a new code after a refused one, from an empty set of slots', async () => {
    const verify = vi
      .fn<(code: string) => Promise<string | null>>()
      .mockResolvedValueOnce('That code isn’t right.')
      .mockResolvedValueOnce(null);
    const screen = await renderForm(verify);

    await screen.getByLabelText('Code').fill('111111');
    await expect.element(screen.getByText('That code isn’t right.')).toBeVisible();

    await screen.getByLabelText('Code').fill('222222');
    await expect.poll(() => verify.mock.calls.map(([code]) => code)).toEqual(['111111', '222222']);
  });
});
