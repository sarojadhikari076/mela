import { describe, expect, it, jest } from '@jest/globals';
import type { AccountContact } from '@mela/contracts';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '../../../test/render';

import { AccountScreen, type AccountScreenProps } from './account-screen';

const SIGN_IN: AccountContact = {
  id: null,
  kind: 'EMAIL',
  value: 'grace@example.com',
  provedAt: null,
};
const MOBILE: AccountContact = {
  id: '019a0000-0000-7000-8000-000000000001',
  kind: 'PHONE',
  value: '+9779841000001',
  provedAt: '2026-11-23T09:49:00.000Z',
};

async function show(props: Partial<AccountScreenProps>) {
  const handlers = {
    onLanguageChange: jest.fn(),
    onThemeChange: jest.fn(),
    onSignIn: jest.fn(),
    onSignOut: jest.fn(),
    onAddContact: jest.fn(),
    onEditName: jest.fn(),
    onRemoveContact: jest.fn(),
  };
  const help = {
    onNotifications: jest.fn(),
    onProblems: jest.fn(),
    onComplain: jest.fn(),
    onMyData: jest.fn(),
    onLegal: jest.fn(),
  };

  await renderScreen(
    <AccountScreen
      contacts={[SIGN_IN, MOBILE]}
      help={help}
      language="en"
      person={{ name: 'Grace Hopper' }}
      theme="system"
      {...handlers}
      {...props}
    />,
  );

  return { ...handlers, ...help };
}

describe('the Account tab (doc 23’s B2)', () => {
  it('asks a new account made by a code for its name', async () => {
    const handlers = await show({ person: { name: '' } });

    await fireEvent.press(screen.getByText('Add your name'));

    expect(handlers.onEditName).toHaveBeenCalled();
  });

  it('writes a mobile as it’s read aloud, and lets it go but not what the account signs in with', async () => {
    const handlers = await show({});

    await fireEvent.press(screen.getByText('+977 984-1000001'));
    await fireEvent.press(
      screen.getAllByText('grace@example.com').at(-1) ?? screen.getByText('Add an email or mobile'),
    );

    expect(handlers.onRemoveContact).toHaveBeenCalledTimes(1);
    expect(handlers.onRemoveContact).toHaveBeenCalledWith(MOBILE);
  });

  it('offers signing in to someone signed out, and keeps the phone’s theme', async () => {
    const handlers = await show({ person: null, contacts: undefined });

    await fireEvent.press(screen.getByText('Sign in'));
    await fireEvent.press(screen.getByText('Dark'));

    expect(handlers.onSignIn).toHaveBeenCalled();
    expect(handlers.onThemeChange).toHaveBeenCalledWith('dark');
    expect(screen.queryByText('Language')).toBeNull();
  });

  it('opens help and rights: notifications, reports, a complaint, the data and the legal pages', async () => {
    const handlers = await show({});

    await fireEvent.press(screen.getByText('Notifications'));
    await fireEvent.press(screen.getByText('Problems you reported'));
    await fireEvent.press(screen.getByText('Complain to Mela'));
    await fireEvent.press(screen.getByText('Your data'));
    await fireEvent.press(screen.getByText('Privacy notice'));

    expect(handlers.onNotifications).toHaveBeenCalled();
    expect(handlers.onProblems).toHaveBeenCalled();
    expect(handlers.onComplain).toHaveBeenCalled();
    expect(handlers.onMyData).toHaveBeenCalled();
    expect(handlers.onLegal).toHaveBeenCalledWith('privacy');
  });

  it('keeps what needs an account from someone signed out, and leaves a complaint and the law', async () => {
    await show({ person: null, contacts: undefined });

    expect(screen.queryByText('Notifications')).toBeNull();
    expect(screen.queryByText('Problems you reported')).toBeNull();
    expect(screen.queryByText('Your data')).toBeNull();
    expect(screen.getByText('Complain to Mela')).toBeTruthy();
    expect(screen.getByText('Terms of use')).toBeTruthy();
  });
});
