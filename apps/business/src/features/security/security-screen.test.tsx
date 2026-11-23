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
    email: 'admin@mela.com',
    hasPassword: true,
    twoStep: 'off',
    connected: [],
    devices: [THIS_PHONE, LAPTOP],
    timeZone: 'Asia/Kathmandu',
    onChangePassword: jest.fn(),
    onEmailPasswordLink: jest.fn(),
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
  it('changes the password, and opens two-step verification', async () => {
    const props = await openSecurity();

    await fireEvent.press(screen.getByText('Change password'));
    await fireEvent.press(screen.getByText('Off'));

    expect(props.onChangePassword).toHaveBeenCalled();
    expect(props.onOpenTwoStep).toHaveBeenCalled();
    expect(screen.getByText('Off')).toBeTruthy();
  });

  it('emails a link to choose a password to someone who signs in with Google alone', async () => {
    const props = await openSecurity({
      hasPassword: false,
      connected: [{ provider: 'google', accountId: 'g-1' }],
    });

    await fireEvent.press(screen.getByText('Email me a link'));

    expect(props.onEmailPasswordLink).toHaveBeenCalled();
    expect(
      screen.getByText(
        'You sign in with Google or Apple, so there’s no password. To add one, we email a link to admin@mela.com.',
      ),
    ).toBeTruthy();
  });

  it('says a role of theirs needs two-step verification', async () => {
    await openSecurity({ twoStep: 'needed' });

    expect(screen.getByText('Needed')).toBeTruthy();
    expect(
      screen.getByText('Your role can move money or change the team, so it’s needed.'),
    ).toBeTruthy();
  });

  it('disconnects Google while a password stays to sign in with', async () => {
    const google = { provider: 'google', accountId: 'g-1' } as const;
    const { onDisconnect } = await openSecurity({ connected: [google] });

    await fireEvent.press(screen.getByText('Google'));
    await fireEvent.press(screen.getByText('Apple'));

    expect(onDisconnect).toHaveBeenCalledTimes(1);
    expect(onDisconnect).toHaveBeenCalledWith(google);
    expect(screen.getByText('Not connected')).toBeTruthy();
  });

  it('never lets go of the last way in', async () => {
    const { onDisconnect } = await openSecurity({
      hasPassword: false,
      connected: [{ provider: 'apple', accountId: 'a-1' }],
    });

    await fireEvent.press(screen.getByText('Apple'));

    expect(onDisconnect).not.toHaveBeenCalled();
  });

  it('lists this phone first, and signs out another device or every other one', async () => {
    const props = await openSecurity();

    await fireEvent.press(screen.getByText('iOS'));
    await fireEvent.press(screen.getByText('Safari on macOS'));
    await fireEvent.press(screen.getByText('Sign out everywhere else'));

    expect(screen.getByText('This device')).toBeTruthy();
    expect(screen.getByText(/^Active 3 days ago · Signed in/)).toBeTruthy();
    expect(props.onSignOutDevice).toHaveBeenCalledTimes(1);
    expect(props.onSignOutDevice).toHaveBeenCalledWith(LAPTOP);
    expect(props.onSignOutOthers).toHaveBeenCalled();
  });

  it('offers no signing out everywhere else when this phone is the only one', async () => {
    await openSecurity({ devices: [THIS_PHONE] });

    expect(screen.queryByText('Sign out everywhere else')).toBeNull();
  });
});
