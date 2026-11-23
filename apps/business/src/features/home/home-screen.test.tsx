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
        onCreateOrganisation={jest.fn()}
        onOpenAccount={jest.fn()}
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
        onCreateOrganisation={jest.fn()}
        onOpenAccount={jest.fn()}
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
        onCreateOrganisation={jest.fn()}
        onOpenAccount={jest.fn()}
        onSwitch={onSwitch}
        user={USER}
      />,
    );
    const row = screen.getByLabelText('Switch to Utsav Party Palace');

    expect(row).toHaveTextContent(/Utsav Party Palace/);
    await fireEvent.press(row);
    expect(onSwitch).toHaveBeenCalledWith(UTSAV);
  });

  it('holds every switch while one is on its way', async () => {
    const onSwitch = jest.fn();

    await renderScreen(
      <HomeScreen
        isSwitching
        onCreateOrganisation={jest.fn()}
        onOpenAccount={jest.fn()}
        onSwitch={onSwitch}
        user={USER}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Switch to Utsav Party Palace'));

    expect(onSwitch).not.toHaveBeenCalled();
  });

  it('opens the account menu from the initials', async () => {
    const onOpenAccount = jest.fn();

    await renderScreen(
      <HomeScreen
        onCreateOrganisation={jest.fn()}
        onOpenAccount={onOpenAccount}
        onSwitch={jest.fn()}
        user={USER}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Accounts and settings'));

    expect(onOpenAccount).toHaveBeenCalled();
    expect(screen.getByText('AA', { includeHiddenElements: true })).toBeTruthy();
  });

  it('offers someone on no team yet to set up an organisation', async () => {
    const onCreateOrganisation = jest.fn();

    await renderScreen(
      <HomeScreen
        onCreateOrganisation={onCreateOrganisation}
        onOpenAccount={jest.fn()}
        onSwitch={jest.fn()}
        user={{ ...USER, activeOrganizationId: null, memberships: [] }}
      />,
    );
    await fireEvent.press(screen.getByText('Set up your organisation'));

    expect(onCreateOrganisation).toHaveBeenCalled();
  });
});
