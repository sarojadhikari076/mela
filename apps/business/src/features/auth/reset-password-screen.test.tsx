import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';
import type { NewPasswordArgs, ResetResult } from '../../shared/password-reset';

import { ResetPasswordScreen } from './reset-password-screen';

const NEW_PASSWORD = 'a-long-new-password';

function resetAnswering(result: ResetResult = { problem: null, isExpired: false }) {
  return jest.fn((_fields: NewPasswordArgs) => Promise.resolve(result));
}

async function choose(password: string, again = password) {
  await fireEvent.changeText(screen.getByLabelText('New password'), password);
  await fireEvent.changeText(screen.getByLabelText('Type it again'), again);
  await fireEvent.press(screen.getByText('Set new password'));
}

describe('choosing a new password', () => {
  it("sets it with the link's token, then says every device was signed out", async () => {
    const onReset = resetAnswering();
    const onDone = jest.fn();

    await renderScreen(
      <ResetPasswordScreen
        onDone={onDone}
        onNewLink={jest.fn()}
        onReset={onReset}
        token="from-the-link"
      />,
    );
    await choose(NEW_PASSWORD);

    expect(onReset).toHaveBeenCalledWith({ token: 'from-the-link', password: NEW_PASSWORD });
    expect(await screen.findByText('Password changed')).toBeTruthy();

    await fireEvent.press(screen.getByText('Sign in'));

    expect(onDone).toHaveBeenCalled();
  });

  it('holds a short password or two that differ, before asking the API', async () => {
    const onReset = resetAnswering();

    await renderScreen(
      <ResetPasswordScreen onDone={jest.fn()} onNewLink={jest.fn()} onReset={onReset} token="t" />,
    );
    await choose('short');

    expect(await screen.findByText('Use at least 12 characters.')).toBeTruthy();

    await choose(NEW_PASSWORD, 'something-else-long');

    expect(await screen.findByText("The passwords don't match.")).toBeTruthy();
    expect(onReset).not.toHaveBeenCalled();
  });

  it('offers a new link for a used or old one', async () => {
    const onNewLink = jest.fn();

    await renderScreen(
      <ResetPasswordScreen
        onDone={jest.fn()}
        onNewLink={onNewLink}
        onReset={resetAnswering({
          problem: 'This link has expired or been used.',
          isExpired: true,
        })}
        token="old"
      />,
    );
    await choose(NEW_PASSWORD);
    await fireEvent.press(await screen.findByText('Send me a new link'));

    expect(screen.getByText('This link has expired or been used.')).toBeTruthy();
    expect(onNewLink).toHaveBeenCalled();
  });

  it('asks for a new link when the link came without its token', async () => {
    await renderScreen(
      <ResetPasswordScreen
        onDone={jest.fn()}
        onNewLink={jest.fn()}
        onReset={resetAnswering()}
        token={null}
      />,
    );

    expect(screen.getByText(/This link isn't complete/)).toBeTruthy();
    expect(screen.queryByLabelText('New password')).toBeNull();
  });

  it('reads in Nepali, with the length in Nepali digits', async () => {
    await renderScreen(
      <ResetPasswordScreen
        onDone={jest.fn()}
        onNewLink={jest.fn()}
        onReset={resetAnswering()}
        token="t"
      />,
      'ne',
    );

    expect(screen.getByText('नयाँ पासवर्ड छान्नुहोस्')).toBeTruthy();
    expect(screen.getByText('कम्तीमा १२ अक्षर।')).toBeTruthy();
  });
});
