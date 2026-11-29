import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '../../../test/msw';
import { render } from '../../../test/render';

import { CodeStep, ContactStep } from './sign-in-steps';

const SEND = '*/v1/auth/email-otp/send-verification-otp';
const SIGN_IN = '*/v1/auth/sign-in/email-otp';
const CONTACT = { email: 'ada@example.com' };

/** Decision 1046, ADR 0015: the storefront signs people in and up by a code, never a password. */
describe('signing in on the storefront', () => {
  it('asks for a code to the address, saying nothing of whether it has an account', async () => {
    const sent: unknown[] = [];
    const onSent = vi.fn();

    server.use(
      http.post(SEND, async ({ request }) => {
        sent.push(await request.json());

        return HttpResponse.json({ success: true });
      }),
    );

    const screen = await render(<ContactStep onSent={onSent} />);

    await screen.getByLabelText('Email address').fill('ada@example.com');
    await screen.getByRole('button', { name: 'Email me a code' }).click();

    await expect.poll(() => onSent.mock.calls).toEqual([[CONTACT]]);
    expect(sent).toEqual([{ email: 'ada@example.com', type: 'sign-in' }]);
  });

  it('signs in the moment the sixth digit is typed', async () => {
    const sent: unknown[] = [];
    const onSignedIn = vi.fn();

    server.use(
      http.post(SIGN_IN, async ({ request }) => {
        sent.push(await request.json());

        return HttpResponse.json({ token: 'session', user: { id: 'u' } });
      }),
    );

    const screen = await render(
      <CodeStep contact={CONTACT} onBack={vi.fn()} onSignedIn={onSignedIn} onTwoStep={vi.fn()} />,
    );

    await expect
      .element(screen.getByText(/We sent a 6-digit code to ada@example\.com/))
      .toBeVisible();
    await screen.getByLabelText('Code').fill('123456');

    await expect.poll(() => onSignedIn.mock.calls.length).toBe(1);
    expect(sent).toEqual([{ email: 'ada@example.com', otp: '123456' }]);
  });

  it("says a refused code is refused, in Mela's words", async () => {
    server.use(
      http.post(SIGN_IN, () =>
        HttpResponse.json({ code: 'INVALID_OTP', message: 'Invalid OTP' }, { status: 400 }),
      ),
    );

    const screen = await render(
      <CodeStep contact={CONTACT} onBack={vi.fn()} onSignedIn={vi.fn()} onTwoStep={vi.fn()} />,
    );

    await screen.getByLabelText('Code').fill('654321');

    await expect
      .element(screen.getByText('That code didn’t work. Check it, or send a new one.'))
      .toBeVisible();
  });

  it('asks for two-step next where Better Auth asks it of the account', async () => {
    const onTwoStep = vi.fn();
    const onSignedIn = vi.fn();

    server.use(http.post(SIGN_IN, () => HttpResponse.json({ twoFactorRedirect: true })));

    const screen = await render(
      <CodeStep contact={CONTACT} onBack={vi.fn()} onSignedIn={onSignedIn} onTwoStep={onTwoStep} />,
    );

    await screen.getByLabelText('Code').fill('222222');

    await expect.poll(() => onTwoStep.mock.calls.length).toBe(1);
    expect(onSignedIn).not.toHaveBeenCalled();
  });
});
