import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import type { SignInFields, SignInResult } from './sign-in';
import { SignInScreen } from './sign-in-screen';

function signInAnswering(...results: SignInResult[]) {
  const answers = [...results];

  return jest.fn((_fields: SignInFields) =>
    Promise.resolve(answers.shift() ?? { problem: null, needsCode: false }),
  );
}

async function enterPassword(email = 'manager@mela.com') {
  await fireEvent.changeText(screen.getByLabelText('Email'), email);
  await fireEvent.changeText(screen.getByLabelText('Password'), 'Admin@123');
  await fireEvent.press(screen.getByText('Sign in'));
}

describe('the sign-in screen', () => {
  it('signs in with the email, tidied, and the password', async () => {
    const onSignIn = signInAnswering();

    await renderScreen(<SignInScreen onForgotPassword={jest.fn()} onSignIn={onSignIn} />);
    await enterPassword(' Manager@Mela.com ');

    await waitFor(() => {
      expect(onSignIn).toHaveBeenCalledWith({ email: 'manager@mela.com', password: 'Admin@123' });
    });
  });

  it("signs in from the keyboard's Return on the password", async () => {
    const onSignIn = signInAnswering();

    await renderScreen(<SignInScreen onForgotPassword={jest.fn()} onSignIn={onSignIn} />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'manager@mela.com');
    await fireEvent(screen.getByLabelText('Email'), 'submitEditing');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'Admin@123');
    expect(onSignIn).not.toHaveBeenCalled();
    await fireEvent(screen.getByLabelText('Password'), 'submitEditing');

    await waitFor(() => {
      expect(onSignIn).toHaveBeenCalledWith({ email: 'manager@mela.com', password: 'Admin@123' });
    });
  });

  it('says what is missing before asking the API', async () => {
    const onSignIn = signInAnswering();

    await renderScreen(<SignInScreen onForgotPassword={jest.fn()} onSignIn={onSignIn} />);
    await fireEvent.press(screen.getByText('Sign in'));

    expect(await screen.findByText('Enter your email address')).toBeTruthy();
    expect(screen.getByText('Enter your password')).toBeTruthy();
    expect(onSignIn).not.toHaveBeenCalled();
  });

  it('shows the problem the API gave', async () => {
    const onSignIn = signInAnswering({
      problem: 'That email or password isn’t right.',
      needsCode: false,
    });

    await renderScreen(<SignInScreen onForgotPassword={jest.fn()} onSignIn={onSignIn} />);
    await enterPassword();

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('That email or password isn’t right.')).toBeTruthy();
  });

  it('asks for the two-step code next, and sends it with the email and password', async () => {
    const onSignIn = signInAnswering({ problem: null, needsCode: true });

    await renderScreen(<SignInScreen onForgotPassword={jest.fn()} onSignIn={onSignIn} />);
    await enterPassword();

    await fireEvent.changeText(
      await screen.findByLabelText('Code from your app, or a backup code'),
      '123 456',
    );
    await fireEvent.press(screen.getByText('Verify'));

    await waitFor(() => {
      expect(onSignIn).toHaveBeenLastCalledWith({
        email: 'manager@mela.com',
        password: 'Admin@123',
        code: '123456',
      });
    });
  });

  it('reads in Nepali', async () => {
    await renderScreen(
      <SignInScreen onForgotPassword={jest.fn()} onSignIn={signInAnswering()} />,
      'ne',
    );

    expect(screen.getByText('मेला बिजनेस')).toBeTruthy();
    expect(screen.getByText('साइन इन')).toBeTruthy();
  });

  it('adds another account under its own heading, with a way back', async () => {
    const onCancel = jest.fn();

    await renderScreen(
      <SignInScreen
        onForgotPassword={jest.fn()}
        heading="Add another account"
        lead="You'll stay signed in to this one."
        onCancel={onCancel}
        onSignIn={signInAnswering()}
      />,
    );
    await fireEvent.press(screen.getByText('Cancel'));

    expect(screen.getByText('Add another account')).toBeTruthy();
    expect(screen.getByText("You'll stay signed in to this one.")).toBeTruthy();
    expect(onCancel).toHaveBeenCalled();
  });

  it('offers no way back when signing in is the only way in', async () => {
    await renderScreen(<SignInScreen onForgotPassword={jest.fn()} onSignIn={signInAnswering()} />);

    expect(screen.queryByText('Cancel')).toBeNull();
  });

  it('asks for a reset link with the address typed so far', async () => {
    const onForgotPassword = jest.fn();

    await renderScreen(
      <SignInScreen onForgotPassword={onForgotPassword} onSignIn={signInAnswering()} />,
    );
    await fireEvent.changeText(screen.getByLabelText('Email'), ' manager@mela.com ');
    await fireEvent.press(screen.getByText('Forgot password?'));

    expect(onForgotPassword).toHaveBeenCalledWith('manager@mela.com');
  });
});
