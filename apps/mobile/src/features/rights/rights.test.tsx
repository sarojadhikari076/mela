import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { DeleteAccountForm, type DeleteAccountFormProps } from './delete-account-form';

describe('closing an account (decision 1048)', () => {
  it('says what goes and what stays, then asks for a code before it deletes anything', async () => {
    const onAsk = jest.fn<DeleteAccountFormProps['onAsk']>(() => Promise.resolve(null));
    const onDelete = jest.fn<DeleteAccountFormProps['onDelete']>(() => Promise.resolve(null));

    await renderScreen(
      <DeleteAccountForm onAsk={onAsk} onDelete={onDelete} sentTo="grace@example.com" />,
    );

    expect(screen.getByText(/Your orders stay with their organisers/)).toBeTruthy();
    expect(screen.getByText('This can’t be undone.')).toBeTruthy();

    expect(screen.getByText(/we send a code to grace@example.com/)).toBeTruthy();

    await fireEvent.press(screen.getByText('Send me a code'));
    await fireEvent.changeText(await screen.findByLabelText('Code'), 'ab3k9q');
    await fireEvent.press(screen.getByText('Delete my account'));

    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledWith('ab3k9q');
    });
    expect(onAsk).toHaveBeenCalledTimes(1);
  });

  it('shows why the code didn’t go, and offers no code field', async () => {
    await renderScreen(
      <DeleteAccountForm
        onAsk={() => Promise.resolve('Too many codes')}
        onDelete={jest.fn(() => Promise.resolve(null))}
        sentTo="+977 984-1000001"
      />,
    );

    await fireEvent.press(screen.getByText('Send me a code'));

    expect(await screen.findByText('Too many codes')).toBeTruthy();
    expect(screen.queryByLabelText('Code')).toBeNull();
  });
});
