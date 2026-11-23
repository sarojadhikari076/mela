import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { ProfileForm, type ProfileFormProps } from './profile-form';

describe('the profile', () => {
  it('saves a new name, trimmed, and says which address signs in', async () => {
    const onSend = jest.fn<ProfileFormProps['onSend']>(() => Promise.resolve(null));

    await renderScreen(<ProfileForm email="admin@mela.com" name="Asha Admin" onSend={onSend} />);

    expect(screen.getByText('You sign in as admin@mela.com.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Your name'), '  Asha Shrestha ');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => {
      expect(onSend).toHaveBeenCalledWith('Asha Shrestha');
    });
  });

  it('saves nothing until the name changes', async () => {
    const onSend = jest.fn<ProfileFormProps['onSend']>(() => Promise.resolve(null));

    await renderScreen(<ProfileForm email="admin@mela.com" name="Asha Admin" onSend={onSend} />);
    await fireEvent.press(screen.getByText('Save'));

    expect(onSend).not.toHaveBeenCalled();
  });

  it('says why it wasn’t saved', async () => {
    await renderScreen(
      <ProfileForm
        email="admin@mela.com"
        name="Asha Admin"
        onSend={jest.fn(() => Promise.resolve('No connection. Try again.'))}
      />,
    );

    await fireEvent.changeText(screen.getByLabelText('Your name'), 'Asha S');
    await fireEvent.press(screen.getByText('Save'));

    expect(await screen.findByText('No connection. Try again.')).toBeTruthy();
  });
});
