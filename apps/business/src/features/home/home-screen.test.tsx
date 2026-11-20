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
} as CurrentUser;

describe('the home screen', () => {
  it('names who is signed in and marks the active organisation', async () => {
    await renderScreen(<HomeScreen onSignOut={jest.fn()} onSwitch={jest.fn()} user={USER} />);

    expect(screen.getByText('Signed in as Ada Admin')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.queryByLabelText('Switch to Dhun Live')).toBeNull();
  });

  it('switches to another organisation', async () => {
    const onSwitch = jest.fn();

    await renderScreen(<HomeScreen onSignOut={jest.fn()} onSwitch={onSwitch} user={USER} />);
    await fireEvent.press(screen.getByLabelText('Switch to Utsav Party Palace'));

    expect(onSwitch).toHaveBeenCalledWith(UTSAV);
  });

  it('signs out', async () => {
    const onSignOut = jest.fn();

    await renderScreen(<HomeScreen onSignOut={onSignOut} onSwitch={jest.fn()} user={USER} />);
    await fireEvent.press(screen.getByText('Sign out'));

    expect(onSignOut).toHaveBeenCalled();
  });
});
