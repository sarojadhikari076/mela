import { describe, expect, it, jest } from '@jest/globals';
import type { SignedInDevice } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { SecurityScreen, type SecurityScreenProps } from './security-screen';

const DAY_MS = 86_400_000;

const THIS_PHONE: SignedInDevice = {
  id: '0193a3c0-0000-7000-8000-000000000001',
  browser: null,
  os: 'iOS',
  kind: 'phone',
  signedInAt: new Date(Date.now() - 10 * DAY_MS).toISOString(),
  lastActiveAt: new Date().toISOString(),
  isCurrent: true,
};

const LAPTOP: SignedInDevice = {
  id: '0193a3c0-0000-7000-8000-000000000002',
  browser: 'Safari',
  os: 'macOS',
  kind: 'desktop',
  signedInAt: '2026-11-01T09:00:00.000Z',
  lastActiveAt: new Date(Date.now() - 3 * DAY_MS).toISOString(),
  isCurrent: false,
};

async function openSecurity(overrides: Partial<SecurityScreenProps> = {}) {
  const props: SecurityScreenProps = {
    twoStep: 'off',
    connected: [],
    devices: [THIS_PHONE, LAPTOP],
    timeZone: 'Asia/Kathmandu',
    onOpenTwoStep: jest.fn(),
    onDisconnect: jest.fn(),
    onSignOutDevice: jest.fn(),
    onSignOutOthers: jest.fn(),
    ...overrides,
  };

  await renderScreen(<SecurityScreen {...props} />);

  return props;
}

describe('Settings › Security', () => {
  it('opens two-step verification, and has no password to change', async () => {
    const props = await openSecurity();

    await fireEvent.press(screen.getByText('Off'));

    expect(props.onOpenTwoStep).toHaveBeenCalled();
    expect(screen.queryByText('Password')).toBeNull();
    expect(screen.queryByText('Change password')).toBeNull();
  });

  it('says a role of theirs needs two-step verification', async () => {
    await openSecurity({ twoStep: 'needed' });

    expect(screen.getByText('Needed')).toBeTruthy();
    expect(
      screen.getByText('Your role can move money or change the team, so it’s needed.'),
    ).toBeTruthy();
  });

  it('disconnects Google, a code staying to sign in with', async () => {
    const google = { provider: 'google', accountId: 'g-1' } as const;
    const { onDisconnect } = await openSecurity({ connected: [google] });

    await fireEvent.press(screen.getByText('Google'));
    await fireEvent.press(screen.getByText('Apple'));

    expect(onDisconnect).toHaveBeenCalledTimes(1);
    expect(onDisconnect).toHaveBeenCalledWith(google);
    expect(screen.getByText('Not connected')).toBeTruthy();
  });

  it('lets go of a connected account even when it is the only one, as a code signs in anyway', async () => {
    const apple = { provider: 'apple', accountId: 'a-1' } as const;
    const { onDisconnect } = await openSecurity({ connected: [apple] });

    await fireEvent.press(screen.getByText('Apple'));

    expect(onDisconnect).toHaveBeenCalledWith(apple);
  });

  it('lists this phone first, and signs out another device or every other one', async () => {
    const props = await openSecurity();

    await fireEvent.press(screen.getByText('iOS'));
    await fireEvent.press(screen.getByText('Safari on macOS'));
    await fireEvent.press(screen.getByText('Sign out others'));

    expect(screen.getByText('This device')).toBeTruthy();
    expect(screen.getByText(/^Active 3 days ago · Signed in/)).toBeTruthy();
    expect(props.onSignOutDevice).toHaveBeenCalledTimes(1);
    expect(props.onSignOutDevice).toHaveBeenCalledWith(LAPTOP);
    expect(props.onSignOutOthers).toHaveBeenCalled();
  });

  it('offers no signing out everywhere else when this phone is the only one', async () => {
    await openSecurity({ devices: [THIS_PHONE] });

    expect(screen.queryByText('Sign out others')).toBeNull();
  });
});
