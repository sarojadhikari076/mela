import { describe, expect, it, jest } from '@jest/globals';
import type { CodeContact, CodeOutcome } from '@mela/native/contact-code';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { SignInScreen, type SignInScreenProps } from './sign-in-screen';

const went = (): Promise<CodeOutcome> => Promise.resolve({ problem: null });

function calls(overrides: Partial<SignInScreenProps['calls']> = {}) {
  return {
    sendCode: jest.fn((_contact: CodeContact) => went()),
    signInWithCode: jest.fn((_contact: CodeContact, _code: string) => went()),
    ...overrides,
  };
}

async function showWith(given = calls(), props: Partial<SignInScreenProps> = {}) {
  const onSignedIn = jest.fn();

  await renderScreen(<SignInScreen calls={given} onSignedIn={onSignedIn} {...props} />);

  return { given, onSignedIn };
}

describe('signing in to Mela Business (ADR 0015)', () => {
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

  it('has no password anywhere', async () => {
    await showWith();

    expect(screen.queryByLabelText('Password')).toBeNull();
    expect(screen.queryByText('Forgot password?')).toBeNull();
  });

  it('says why a code was refused, and stays on it', async () => {
    const refused = calls({
      signInWithCode: jest.fn(() => Promise.resolve({ problem: 'That code didn’t work.' })),
    });
    const { onSignedIn } = await showWith(refused);

    await fireEvent.changeText(screen.getByLabelText('Email address'), 'owner@mela.com');
    await fireEvent.press(screen.getByText('Email me a code'));
    await fireEvent.changeText(await screen.findByLabelText('Code'), '123456');
    await fireEvent.press(screen.getByText('Sign in'));

    expect(await screen.findByText('That code didn’t work.')).toBeTruthy();
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it('asks for nothing it can tell is wrong: no address, a short code', async () => {
    const { given } = await showWith();

    await fireEvent.press(screen.getByText('Email me a code'));
    expect(screen.getByText('Enter an email address like you@example.com')).toBeTruthy();
    expect(given.sendCode).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Email address'), 'owner@mela.com');
    await fireEvent.press(screen.getByText('Email me a code'));
    await fireEvent.changeText(await screen.findByLabelText('Code'), '12');
    await fireEvent.press(screen.getByText('Sign in'));

    expect(await screen.findByText('Enter the 6-digit code we sent you')).toBeTruthy();
    expect(given.signInWithCode).not.toHaveBeenCalled();
  });

  it('fills in the address an invitation is for, and goes back to change it', async () => {
    await showWith(calls(), { initialEmail: 'door@mela.com' });

    expect(screen.getByDisplayValue('door@mela.com')).toBeTruthy();

    await fireEvent.press(screen.getByText('Email me a code'));
    await fireEvent.press(await screen.findByText('Use another email'));

    expect(screen.getByLabelText('Email address')).toBeTruthy();
  });

  it('offers the other way round, and the terms a new account agrees to', async () => {
    const press = jest.fn();
    const onOpenTerms = jest.fn();

    await showWith(calls(), {
      heading: 'Create your account',
      onOpenTerms,
      onSwitch: { label: 'I have an account', press },
    });

    expect(screen.getByText('Create your account')).toBeTruthy();

    await fireEvent.press(screen.getByText('Organiser terms'));
    await fireEvent.press(screen.getByText('I have an account'));

    expect(onOpenTerms).toHaveBeenCalledWith('organiser-terms');
    expect(press).toHaveBeenCalled();
  });

  it('has a way back when it is not the only way in', async () => {
    const onCancel = jest.fn();

    await showWith(calls(), { heading: 'Add another account', onCancel });
    await fireEvent.press(screen.getByText('Cancel'));

    expect(onCancel).toHaveBeenCalled();
  });
});
