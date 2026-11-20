import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { DeviceStore } from '@mela/native/device-store';
import { fireEvent, screen } from '@testing-library/react-native';
import { authenticateAsync, type LocalAuthenticationResult } from 'expo-local-authentication';
import { useState } from 'react';
import { AppState, Button, Text, type AppStateStatus } from 'react-native';

import { renderScreen } from '../../test/render';
import { LOCK_AFTER_MS } from '../lib/lock';

import { AppLockProvider, useAppLock } from './app-lock';
import { LanguageProvider } from './language';

const authenticate = jest.mocked(authenticateAsync);
const NOW = 1_800_000_000_000;

let changeAppState: (state: AppStateStatus) => void = () => undefined;

function phoneStore(saved: Record<string, string> = {}): DeviceStore & { saved: typeof saved } {
  return {
    saved,
    read: (name) => saved[name] ?? null,
    write: (name, value) => {
      saved[name] = value;
    },
    forget: (name) => {
      Reflect.deleteProperty(saved, name);

      return Promise.resolve();
    },
  };
}

function answers(...results: boolean[]) {
  for (const success of results) {
    authenticate.mockResolvedValueOnce({ success } as LocalAuthenticationResult);
  }
}

/** What a screen sees of the lock, and the two things it can ask of it. */
function Probe() {
  const lock = useAppLock();

  return (
    <>
      <Text>{lock.isLocked ? 'locked' : 'open'}</Text>
      <Text>{lock.isOn ? 'lock on' : 'lock off'}</Text>
      <Text>{`method: ${lock.methodName ?? 'none'}`}</Text>
      <Button onPress={() => void lock.unlock()} title="unlock" />
      <Button onPress={() => void lock.setOn(true)} title="turn on" />
    </>
  );
}

async function openApp(store: DeviceStore, isSignedIn = true) {
  await renderScreen(
    <AppLockProvider isSignedIn={isSignedIn} store={store}>
      <Probe />
    </AppLockProvider>,
  );
}

async function moveTo(state: AppStateStatus, at: number) {
  jest.spyOn(Date, 'now').mockReturnValue(at);
  changeAppState(state);
  await screen.findByText(/locked|open/);
}

beforeEach(() => {
  authenticate.mockReset();
  authenticate.mockResolvedValue({ success: true });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    changeAppState = listener;
    return { remove: jest.fn() };
  });
});

describe('the app lock', () => {
  it('locks as the app opens and asks for Face ID at once', async () => {
    answers(false);

    await openApp(phoneStore({ 'app-lock': 'on' }));

    expect(await screen.findByText('locked')).toBeTruthy();
    expect(authenticate).toHaveBeenCalledTimes(1);
  });

  it("asks once as the app opens, though the account's language arrives after the phone's", async () => {
    answers(false);

    function LanguageArrives() {
      const [language, setLanguage] = useState<'en' | 'ne'>('en');

      return (
        <LanguageProvider language={language}>
          <AppLockProvider isSignedIn store={phoneStore({ 'app-lock': 'on' })}>
            <Probe />
            <Button
              onPress={() => {
                setLanguage('ne');
              }}
              title="account's language"
            />
          </AppLockProvider>
        </LanguageProvider>
      );
    }

    await renderScreen(<LanguageArrives />);
    await screen.findByText('locked');
    await fireEvent.press(screen.getByText("account's language"));
    await screen.findByText('locked');

    expect(authenticate).toHaveBeenCalledTimes(1);
  });

  it('opens once the owner proves it is them', async () => {
    answers(false, true);

    await openApp(phoneStore({ 'app-lock': 'on' }));
    await screen.findByText('locked');
    await fireEvent.press(screen.getByText('unlock'));

    expect(await screen.findByText('open')).toBeTruthy();
  });

  it('locks again after five minutes away, and not before', async () => {
    await openApp(phoneStore({ 'app-lock': 'on' }));
    await screen.findByText('open');

    await moveTo('background', NOW);
    await moveTo('active', NOW + LOCK_AFTER_MS - 1000);
    expect(screen.getByText('open')).toBeTruthy();

    answers(false);
    await moveTo('background', NOW);
    await moveTo('active', NOW + LOCK_AFTER_MS);
    expect(await screen.findByText('locked')).toBeTruthy();
  });

  it('never locks while no one is signed in', async () => {
    await openApp(phoneStore({ 'app-lock': 'on' }), false);

    expect(await screen.findByText('open')).toBeTruthy();
    expect(authenticate).not.toHaveBeenCalled();
  });

  it('stays off when the owner cancels turning it on', async () => {
    const store = phoneStore();

    answers(false);
    await openApp(store);
    await fireEvent.press(screen.getByText('turn on'));

    expect(screen.getByText('lock off')).toBeTruthy();
    expect(store.saved['app-lock']).toBeUndefined();
  });

  it('turns on once the owner proves it is them, and is not offered again', async () => {
    const store = phoneStore();

    await openApp(store);
    await fireEvent.press(screen.getByText('turn on'));

    expect(await screen.findByText('lock on')).toBeTruthy();
    expect(store.saved).toEqual({ 'app-lock': 'on', 'app-lock-offered': 'yes' });
  });

  it("names the phone's way of unlocking", async () => {
    await openApp(phoneStore());

    expect(await screen.findByText('method: Face ID')).toBeTruthy();
  });
});
