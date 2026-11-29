import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { NameScreen, type NameScreenProps } from './name-screen';

describe('a new account’s name (ADR 0015)', () => {
  it('saves the name, trimmed', async () => {
    const onSend = jest.fn<NameScreenProps['onSend']>(() => Promise.resolve(null));

    await renderScreen(<NameScreen onSend={onSend} onSignOut={jest.fn()} />);
    await fireEvent.changeText(screen.getByLabelText('Your name'), '  Asha Shrestha ');
    await fireEvent.press(screen.getByText('Continue'));

    await waitFor(() => {
      expect(onSend).toHaveBeenCalledWith('Asha Shrestha');
    });
  });

  it('asks for a name before asking the API, and can sign out instead', async () => {
    const onSend = jest.fn<NameScreenProps['onSend']>(() => Promise.resolve(null));
    const onSignOut = jest.fn();

    await renderScreen(<NameScreen onSend={onSend} onSignOut={onSignOut} />);
    await fireEvent.press(screen.getByText('Continue'));

    expect(await screen.findByText('Enter your name')).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Sign out'));

    expect(onSignOut).toHaveBeenCalled();
  });
});
