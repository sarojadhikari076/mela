import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';
import type { CodeContact } from '../../shared/use-contact-code';

import type { Outcome } from './sign-in-calls';
import { SignInScreen } from './sign-in-screen';

const went = (): Promise<Outcome> => Promise.resolve({ problem: null });

function calls(overrides: Partial<Parameters<typeof SignInScreen>[0]['calls']> = {}) {
  return {
    sendCode: jest.fn((_contact: CodeContact) => went()),
    signInWithCode: jest.fn((_contact: CodeContact, _code: string) => went()),
    signInWithPassword: jest.fn((_email: string, _password: string) => went()),
    verifyTwoStep: jest.fn((_code: string) => went()),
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

describe('signing in to Mela (decision 1034)', () => {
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
        Promise.resolve({ problem: 'This account signs in with its password.' }),
      ),
    });
    const { onSignedIn } = await showWith(refused);

    await fireEvent.changeText(screen.getByLabelText('Email address'), 'owner@mela.com');
    await fireEvent.press(screen.getByText('Email me a code'));
    await fireEvent.changeText(await screen.findByLabelText('Code'), '123456');
    await fireEvent.press(screen.getByText('Sign in'));

    expect(await screen.findByText('This account signs in with its password.')).toBeTruthy();
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it('asks for nothing it can tell is wrong: no address, no code', async () => {
    const { given } = await showWith();

    await fireEvent.press(screen.getByText('Email me a code'));

    expect(screen.getByText('Enter an email address like you@example.com')).toBeTruthy();
    expect(given.sendCode).not.toHaveBeenCalled();
  });

  it('signs in with a password, then two-step’s code where the account has it on', async () => {
    const twoStep = calls({
      signInWithPassword: jest.fn(() => Promise.resolve({ problem: null, needsTwoStep: true })),
    });
    const { given, onSignedIn } = await showWith(twoStep);

    await fireEvent.press(screen.getByText('Use a password instead'));
    await fireEvent.changeText(screen.getByLabelText('Email address'), 'admin@mela.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'Admin@123');
    await fireEvent.press(screen.getByText('Sign in'));

    expect(await screen.findByText('Two-step verification')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Code'), '654321');
    await fireEvent.press(screen.getByText('Sign in'));

    await waitFor(() => {
      expect(given.verifyTwoStep).toHaveBeenCalledWith('654321');
    });
    expect(onSignedIn).toHaveBeenCalled();
  });
});
