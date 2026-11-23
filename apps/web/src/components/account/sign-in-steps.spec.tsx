import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '../../../test/msw';
import { render } from '../../../test/render';

import { CodeStep, ContactStep, PasswordStep } from './sign-in-steps';

const SEND = '*/v1/auth/email-otp/send-verification-otp';
const SIGN_IN = '*/v1/auth/sign-in/email-otp';
const PASSWORD = '*/v1/auth/sign-in/email';
const CONTACT = { email: 'ada@example.com' };

/** Decision 1046: the storefront signs buyers in and up the ways Mela does (decision 1034). */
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
      <CodeStep contact={CONTACT} onBack={vi.fn()} onSignedIn={onSignedIn} />,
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
      <CodeStep contact={CONTACT} onBack={vi.fn()} onSignedIn={vi.fn()} />,
    );

    await screen.getByLabelText('Code').fill('654321');

    await expect
      .element(screen.getByText('That code didn’t work. Check it, or send a new one.'))
      .toBeVisible();
  });

  it("tells a team's account to use its password, as a code never stands in for one", async () => {
    server.use(
      http.post(SIGN_IN, () =>
        HttpResponse.json({ code: 'SIGN_IN_WITH_PASSWORD' }, { status: 403 }),
      ),
    );

    const screen = await render(
      <CodeStep contact={CONTACT} onBack={vi.fn()} onSignedIn={vi.fn()} />,
    );

    await screen.getByLabelText('Code').fill('111111');

    await expect
      .element(screen.getByText('This account signs in with its password, as on Mela’s dashboard.'))
      .toBeVisible();
  });

  it('asks for two-step after a right password, where the account has it on', async () => {
    const onTwoStep = vi.fn();
    const onSignedIn = vi.fn();

    server.use(http.post(PASSWORD, () => HttpResponse.json({ twoFactorRedirect: true })));

    const screen = await render(<PasswordStep onSignedIn={onSignedIn} onTwoStep={onTwoStep} />);

    await screen.getByLabelText('Email address').fill('ada@example.com');
    await screen.getByLabelText('Password').fill('correct-horse');
    await screen.getByRole('button', { name: 'Sign in' }).click();

    await expect.poll(() => onTwoStep.mock.calls.length).toBe(1);
    expect(onSignedIn).not.toHaveBeenCalled();
  });
});
