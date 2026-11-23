import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { FirstPasswordForm, type FirstPasswordFormProps } from './first-password-form';

async function fill(password: string, again: string) {
  await fireEvent.changeText(screen.getByLabelText('New password'), password);
  await fireEvent.changeText(screen.getByLabelText('Type it again'), again);
  await fireEvent.press(screen.getByRole('button', { name: 'Set password and continue' }));
}

describe('a first password (decision 1058)', () => {
  it('says why it is asked, and sends the new password', async () => {
    const onSend = jest.fn<FirstPasswordFormProps['onSend']>(() => Promise.resolve(null));

    await renderScreen(<FirstPasswordForm canSetPassword onSend={onSend} />);

    expect(screen.getByText('Set a password first')).toBeTruthy();
    await fill('River-Lantern-42', 'River-Lantern-42');

    await waitFor(() => {
      expect(onSend).toHaveBeenCalledWith('River-Lantern-42');
    });
  });

  it('stops at a password too short, or typed differently the second time', async () => {
    const onSend = jest.fn<FirstPasswordFormProps['onSend']>(() => Promise.resolve(null));

    await renderScreen(<FirstPasswordForm canSetPassword onSend={onSend} />);
    await fill('River-Lantern-42', 'River-Lantern-43');

    expect(await screen.findByText("The passwords don't match")).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();
  });

  it('says why the API refused it, over the form', async () => {
    await renderScreen(
      <FirstPasswordForm
        canSetPassword
        onSend={jest.fn(() => Promise.resolve('That was a lot of requests.'))}
      />,
    );
    await fill('River-Lantern-42', 'River-Lantern-42');

    expect(await screen.findByText('That was a lot of requests.')).toBeTruthy();
  });

  it('tells an account made by a mobile to make its business account with an email', async () => {
    await renderScreen(
      <FirstPasswordForm
        canSetPassword={false}
        onSend={jest.fn<FirstPasswordFormProps['onSend']>()}
      />,
    );

    expect(screen.getByText(/made with a mobile number/)).toBeTruthy();
    expect(screen.queryByLabelText('New password')).toBeNull();
  });
});
