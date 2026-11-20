import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';
import type { DeletionResult } from '../../shared/accounts';

import { DeleteAccountScreen } from './delete-account-screen';

function deletionAnswering(result: DeletionResult) {
  return jest.fn((_confirmEmail: string) => Promise.resolve(result));
}

describe('deleting the account', () => {
  it('holds the button until the address is typed back, then deletes', async () => {
    const onDelete = deletionAnswering({ outcome: 'deleted' });

    await renderScreen(
      <DeleteAccountScreen email="manager@mela.com" onDelete={onDelete} onKeep={jest.fn()} />,
    );
    await fireEvent.press(screen.getByText('Delete account'));

    expect(onDelete).not.toHaveBeenCalled();

    await fireEvent.changeText(
      screen.getByLabelText('Type your email to confirm'),
      ' Manager@Mela.com ',
    );
    await fireEvent.press(screen.getByText('Delete account'));

    expect(onDelete).toHaveBeenCalledWith('Manager@Mela.com');
  });

  it('names what to hand over or close first when the API refuses', async () => {
    await renderScreen(
      <DeleteAccountScreen
        email="admin@mela.com"
        onDelete={deletionAnswering({
          outcome: 'blocked',
          blockedBy: ['Dhun Live', 'Utsav Party Palace'],
        })}
        onKeep={jest.fn()}
      />,
    );
    await fireEvent.changeText(
      screen.getByLabelText('Type your email to confirm'),
      'admin@mela.com',
    );
    await fireEvent.press(screen.getByText('Delete account'));

    await waitFor(() => {
      expect(screen.getByText('Dhun Live · Utsav Party Palace')).toBeTruthy();
    });
    expect(screen.getByText('Transfer or close these first:')).toBeTruthy();
  });

  it('keeps the account', async () => {
    const onKeep = jest.fn();

    await renderScreen(
      <DeleteAccountScreen
        email="admin@mela.com"
        onDelete={deletionAnswering({ outcome: 'failed' })}
        onKeep={onKeep}
      />,
    );
    await fireEvent.press(screen.getByText('Keep account'));

    expect(onKeep).toHaveBeenCalled();
  });
});
