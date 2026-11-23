import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { SignUpScreen, type SignUpScreenProps } from './sign-up-screen';

const ASHA = { name: 'Asha Shrestha', email: 'asha@utsav.example', password: 'River-Lantern-42' };

async function openSignUp(overrides: Partial<SignUpScreenProps> = {}) {
  const props: SignUpScreenProps = {
    onSignUp: jest.fn<SignUpScreenProps['onSignUp']>(() => Promise.resolve(null)),
    onVerify: jest.fn<SignUpScreenProps['onVerify']>(() => Promise.resolve(null)),
    onResend: jest.fn<SignUpScreenProps['onResend']>(() => Promise.resolve(null)),
    onSignIn: jest.fn(),
    onOpenTerms: jest.fn(),
    ...overrides,
  };

  await renderScreen(<SignUpScreen {...props} />);

  return props;
}

async function fillDetails() {
  await fireEvent.changeText(screen.getByLabelText('Your name'), ASHA.name);
  await fireEvent.changeText(screen.getByLabelText('Email'), ASHA.email);
  await fireEvent.changeText(screen.getByLabelText('Password'), ASHA.password);
  await fireEvent.press(screen.getByText('Create account'));
}

describe('signing up on the phone', () => {
  it('makes the account, then takes the emailed code and signs in with it', async () => {
    const props = await openSignUp();

    await fillDetails();
    await fireEvent.changeText(await screen.findByLabelText('Code from the email'), '123456');
    await fireEvent.press(screen.getByText('Verify'));

    expect(props.onSignUp).toHaveBeenCalledWith(ASHA);
    expect(
      screen.getByText(
        'We sent a 6-digit code to asha@utsav.example. It also confirms the address.',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(props.onVerify).toHaveBeenCalledWith(ASHA, '123456');
    });
  });

  it('asks for a password long enough before making anything', async () => {
    const props = await openSignUp();

    await fireEvent.changeText(screen.getByLabelText('Your name'), ASHA.name);
    await fireEvent.changeText(screen.getByLabelText('Email'), ASHA.email);
    await fireEvent.changeText(screen.getByLabelText('Password'), 'short');
    await fireEvent.press(screen.getByText('Create account'));

    expect(await screen.findByText('Use at least 12 characters')).toBeTruthy();
    expect(props.onSignUp).not.toHaveBeenCalled();
  });

  it('sends a new code, and goes back to change the address', async () => {
    const props = await openSignUp();

    await fillDetails();
    await fireEvent.press(await screen.findByText('Send a new code'));

    expect(await screen.findByText('New code sent.')).toBeTruthy();
    expect(props.onResend).toHaveBeenCalledWith(ASHA.email);

    await fireEvent.press(screen.getByText('Change email'));

    expect(screen.getByLabelText('Your name')).toBeTruthy();
  });

  it('says why a code was refused, and opens the terms and sign-in', async () => {
    const props = await openSignUp({
      onVerify: jest.fn<SignUpScreenProps['onVerify']>(() =>
        Promise.resolve('That code isn’t right.'),
      ),
    });

    await fireEvent.press(screen.getByText('Organiser terms'));
    await fireEvent.press(screen.getByText('I have an account'));
    await fillDetails();
    await fireEvent.changeText(await screen.findByLabelText('Code from the email'), '000000');
    await fireEvent.press(screen.getByText('Verify'));

    expect(await screen.findByText('That code isn’t right.')).toBeTruthy();
    expect(props.onOpenTerms).toHaveBeenCalledWith('organiser-terms');
    expect(props.onSignIn).toHaveBeenCalled();
  });
});
