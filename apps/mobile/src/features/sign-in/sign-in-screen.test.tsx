import { describe, expect, it, jest } from '@jest/globals';
import type { CodeContact, CodeOutcome } from '@mela/native/contact-code';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { SignInScreen } from './sign-in-screen';

const went = (): Promise<CodeOutcome> => Promise.resolve({ problem: null });

function calls(overrides: Partial<Parameters<typeof SignInScreen>[0]['calls']> = {}) {
  return {
    sendCode: jest.fn((_contact: CodeContact) => went()),
    signInWithCode: jest.fn((_contact: CodeContact, _code: string) => went()),
    ...overrides,
  };
}

async function showWith(given = calls()) {
  const onSignedIn = jest.fn();

  await renderScreen(
    <SignInScreen calls={given} onCancel={jest.fn()} onRead={jest.fn()} onSignedIn={onSignedIn} />,
  );

  return { given, onSignedIn };
}

describe('signing in to Mela (decision 1034, ADR 0015)', () => {
  it('emails a code, then signs in with it', async () => {
    const { given, onSignedIn } = await showWith();

    await fireEvent.changeText(screen.getByLabelText('Email address'), ' Asha@Example.com ');
    await fireEvent.press(screen.getByText('Email me a code'));

    expect(given.sendCode).toHaveBeenCalledWith({ email: 'asha@example.com' });
    expect(await screen.findByText(/We sent a 6-digit code to Asha@Example.com/)).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Code'), '482 913');
    await fireEvent.press(screen.getByText('Sign in'));

    await waitFor(() => {
      expect(given.signInWithCode).toHaveBeenCalledWith({ email: 'asha@example.com' }, '482913');
    });
    expect(onSignedIn).toHaveBeenCalled();
  });

  it('texts a code to a mobile, read in its country, and says where it went', async () => {
    const { given } = await showWith();

    await fireEvent.press(screen.getByText('Mobile'));
    await fireEvent.changeText(screen.getByLabelText('Mobile number'), '9841000001');
    await fireEvent.press(screen.getByText('Text me a code'));

    expect(given.sendCode).toHaveBeenCalledWith({ phone: '9841000001', country: 'NP' });
    expect(await screen.findByText(/\+977 984-1000001/)).toBeTruthy();
  });

  it('says why a code was refused, and stays on it', async () => {
    const refused = calls({
      signInWithCode: jest.fn(() =>
        Promise.resolve({ problem: 'That code isn’t right. Check it, or ask for a new one.' }),
      ),
    });
    const { onSignedIn } = await showWith(refused);

    await fireEvent.changeText(screen.getByLabelText('Email address'), 'owner@mela.com');
    await fireEvent.press(screen.getByText('Email me a code'));
    await fireEvent.changeText(await screen.findByLabelText('Code'), '123456');
    await fireEvent.press(screen.getByText('Sign in'));

    expect(
      await screen.findByText('That code isn’t right. Check it, or ask for a new one.'),
    ).toBeTruthy();
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it('asks for nothing it can tell is wrong: no address, no code', async () => {
    const { given } = await showWith();

    await fireEvent.press(screen.getByText('Email me a code'));

    expect(screen.getByText('Enter an email address like you@example.com')).toBeTruthy();
    expect(given.sendCode).not.toHaveBeenCalled();
  });

  it('offers no password, as nobody has one (ADR 0015)', async () => {
    await showWith();

    expect(screen.queryByText('Use a password instead')).toBeNull();
    expect(screen.queryByLabelText('Password')).toBeNull();
  });
});
