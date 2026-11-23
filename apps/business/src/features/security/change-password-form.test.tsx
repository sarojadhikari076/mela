import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { ChangePasswordForm, type ChangePasswordFormProps } from './change-password-form';

async function fill(current: string, next: string, again: string) {
  await fireEvent.changeText(screen.getByLabelText('Current password'), current);
  await fireEvent.changeText(screen.getByLabelText('New password'), next);
  await fireEvent.changeText(screen.getByLabelText('Type it again'), again);
  await fireEvent.press(screen.getByRole('button', { name: 'Change password' }));
}

describe('changing the password', () => {
  it('sends the current password and the new one', async () => {
    const onSend = jest.fn<ChangePasswordFormProps['onSend']>(() => Promise.resolve(null));

    await renderScreen(<ChangePasswordForm onSend={onSend} />);
    await fill('Admin@123', 'River-Lantern-42', 'River-Lantern-42');

    await waitFor(() => {
      expect(onSend).toHaveBeenCalledWith('Admin@123', 'River-Lantern-42');
    });
  });

  it('stops at a new password typed differently the second time', async () => {
    const onSend = jest.fn<ChangePasswordFormProps['onSend']>(() => Promise.resolve(null));

    await renderScreen(<ChangePasswordForm onSend={onSend} />);
    await fill('Admin@123', 'River-Lantern-42', 'River-Lantern-43');

    expect(await screen.findByText("The passwords don't match")).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();
  });

  it('says why the API refused it, over the form', async () => {
    await renderScreen(
      <ChangePasswordForm onSend={jest.fn(() => Promise.resolve('That password isn’t right.'))} />,
    );
    await fill('Wrong@123', 'River-Lantern-42', 'River-Lantern-42');

    expect(await screen.findByText('That password isn’t right.')).toBeTruthy();
  });
});
