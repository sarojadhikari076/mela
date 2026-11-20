import { focusManager, onlineManager } from '@tanstack/react-query';
import type { NetworkState } from 'expo-network';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { connectQueriesToDevice } from './device';

type Listener<T> = (value: T) => void;

type Phone = {
  network?: Listener<NetworkState>;
  appState?: Listener<string>;
  startsWith: NetworkState;
};

const phone = vi.hoisted<Phone>(() => ({ startsWith: {} }));

vi.mock('expo-network', () => ({
  getNetworkStateAsync: () => Promise.resolve(phone.startsWith),
  addNetworkStateListener: (listener: Listener<NetworkState>) => {
    phone.network = listener;
    return { remove: vi.fn() };
  },
}));

vi.mock('react-native', () => ({
  AppState: {
    addEventListener: (_event: 'change', listener: Listener<string>) => {
      phone.appState = listener;
      return { remove: vi.fn() };
    },
  },
}));

function connect(startsWith: NetworkState = { isConnected: true }) {
  phone.startsWith = startsWith;
  connectQueriesToDevice();
}

afterEach(() => {
  onlineManager.setOnline(true);
  focusManager.setFocused(undefined);
});

describe('connectQueriesToDevice', () => {
  it('holds queries while the phone is offline and lets them go on reconnecting', () => {
    connect();

    phone.network?.({ isConnected: false });
    expect(onlineManager.isOnline()).toBe(false);

    phone.network?.({ isConnected: true });
    expect(onlineManager.isOnline()).toBe(true);
  });

  it('starts offline when the phone opens the app with no connection', async () => {
    connect({ isConnected: false });

    await vi.waitFor(() => {
      expect(onlineManager.isOnline()).toBe(false);
    });
  });

  it('counts a connection the phone cannot yet name as online', () => {
    connect();

    phone.network?.({ isConnected: false });
    phone.network?.({});

    expect(onlineManager.isOnline()).toBe(true);
  });

  it('refreshes when the app comes back to the front', () => {
    connect();

    phone.appState?.('background');
    expect(focusManager.isFocused()).toBe(false);

    phone.appState?.('active');
    expect(focusManager.isFocused()).toBe(true);
  });
});
