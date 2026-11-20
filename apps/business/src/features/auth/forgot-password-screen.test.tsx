import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { ForgotPasswordScreen } from './forgot-password-screen';

function sendAnswering(problem: string | null = null) {
  return jest.fn((_email: string) => Promise.resolve(problem));
}

describe('asking for a reset link', () => {
  it("starts from the address typed on sign-in, and says the same whoever's it is", async () => {
    const onSend = sendAnswering();

    await renderScreen(
      <ForgotPasswordScreen
        initialEmail="manager@mela.com"
        onBackToSignIn={jest.fn()}
        onSend={onSend}
      />,
    );
    await fireEvent.press(screen.getByText('Send reset link'));

    expect(onSend).toHaveBeenCalledWith('manager@mela.com');
    expect(await screen.findByText('Check your email')).toBeTruthy();
    expect(screen.getByText(/If manager@mela.com has a Mela account/)).toBeTruthy();
  });

  it('says what is wrong with the address before asking the API', async () => {
    const onSend = sendAnswering();

    await renderScreen(
      <ForgotPasswordScreen initialEmail="" onBackToSignIn={jest.fn()} onSend={onSend} />,
    );
    await fireEvent.changeText(screen.getByLabelText('Email'), 'not-an-address');
    await fireEvent.press(screen.getByText('Send reset link'));

    expect(await screen.findByText('Enter your email address')).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();
  });

  it('keeps the form, with the problem, when the API could not be asked', async () => {
    await renderScreen(
      <ForgotPasswordScreen
        initialEmail="manager@mela.com"
        onBackToSignIn={jest.fn()}
        onSend={sendAnswering('No connection. Find signal and try again.')}
      />,
    );
    await fireEvent.press(screen.getByText('Send reset link'));

    await waitFor(() => {
      expect(screen.getByText('No connection. Find signal and try again.')).toBeTruthy();
    });
    expect(screen.queryByText('Check your email')).toBeNull();
  });

  it('reads in Nepali', async () => {
    await renderScreen(
      <ForgotPasswordScreen initialEmail="" onBackToSignIn={jest.fn()} onSend={sendAnswering()} />,
      'ne',
    );

    expect(screen.getByText('रिसेट लिङ्क पठाउनुहोस्')).toBeTruthy();
  });
});
