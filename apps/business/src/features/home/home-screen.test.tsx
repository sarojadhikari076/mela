import { describe, expect, it, jest } from '@jest/globals';
import type { CurrentUser } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { HomeScreen } from './home-screen';

const DHUN = '019a0000-0000-7000-8000-000000000001';
const UTSAV = '019a0000-0000-7000-8000-000000000002';

const membership = (id: string, name: string) =>
  ({ id, name, role: 'admin' }) as CurrentUser['memberships'][number];

const USER = {
  id: '019a0000-0000-7000-8000-0000000000aa',
  name: 'Ada Admin',
  email: 'admin@mela.com',
  activeOrganizationId: DHUN,
  memberships: [membership(DHUN, 'Dhun Live'), membership(UTSAV, 'Utsav Party Palace')],
  viewing: null,
} as CurrentUser;

describe('the home screen', () => {
  it('names who is signed in and marks the active organisation', async () => {
    await renderScreen(
      <HomeScreen
        onOpenSettings={jest.fn()}
        onSignOut={jest.fn()}
        onSwitch={jest.fn()}
        user={USER}
      />,
    );

    expect(screen.getByText('Signed in as Ada Admin')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.queryByLabelText('Switch to Dhun Live')).toBeNull();
  });

  it('marks the first organisation before the session has chosen one, as the dashboard does', async () => {
    const firstSignIn = { ...USER, activeOrganizationId: null };

    await renderScreen(
      <HomeScreen
        onOpenSettings={jest.fn()}
        onSignOut={jest.fn()}
        onSwitch={jest.fn()}
        user={firstSignIn}
      />,
    );

    expect(screen.queryByLabelText('Switch to Dhun Live')).toBeNull();
    expect(screen.getByLabelText('Switch to Utsav Party Palace')).toBeTruthy();
  });

  it('switches to another organisation', async () => {
    const onSwitch = jest.fn();

    await renderScreen(
      <HomeScreen
        onOpenSettings={jest.fn()}
        onSignOut={jest.fn()}
        onSwitch={onSwitch}
        user={USER}
      />,
    );
    const button = screen.getByLabelText('Switch to Utsav Party Palace');

    expect(button).toHaveTextContent('Switch');
    await fireEvent.press(button);
    expect(onSwitch).toHaveBeenCalledWith(UTSAV);
  });

  it('holds every switch while one is on its way', async () => {
    const onSwitch = jest.fn();

    await renderScreen(
      <HomeScreen
        isSwitching
        onOpenSettings={jest.fn()}
        onSignOut={jest.fn()}
        onSwitch={onSwitch}
        user={USER}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Switch to Utsav Party Palace'));

    expect(onSwitch).not.toHaveBeenCalled();
  });

  it('opens the settings', async () => {
    const onOpenSettings = jest.fn();

    await renderScreen(
      <HomeScreen
        onOpenSettings={onOpenSettings}
        onSignOut={jest.fn()}
        onSwitch={jest.fn()}
        user={USER}
      />,
    );
    await fireEvent.press(screen.getByText('Settings'));

    expect(onOpenSettings).toHaveBeenCalled();
  });

  it('signs out', async () => {
    const onSignOut = jest.fn();

    await renderScreen(
      <HomeScreen
        onOpenSettings={jest.fn()}
        onSignOut={onSignOut}
        onSwitch={jest.fn()}
        user={USER}
      />,
    );
    await fireEvent.press(screen.getByText('Sign out'));

    expect(onSignOut).toHaveBeenCalled();
  });
});
