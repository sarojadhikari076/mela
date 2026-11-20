import { expoClient } from '@better-auth/expo/client';
import {
  AUTH_BASE_PATH,
  NATIVE_APP_HEADER,
  NATIVE_APP_SCHEMES,
  nativeAppHeader,
  type NativeAppClient,
} from '@mela/contracts';
import { organizationClient, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';

/**
 * The session never leaves this phone: it is kept in the Keychain or Keystore, readable only while
 * the phone is unlocked and never restored to another device from a backup (decision 981).
 */
const ON_THIS_DEVICE: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const sessionStore = {
  getItem: (key: string) => SecureStore.getItem(key, ON_THIS_DEVICE),
  getItemAsync: (key: string) => SecureStore.getItemAsync(key, ON_THIS_DEVICE),
  setItem: (key: string, value: string) => {
    SecureStore.setItem(key, value, ON_THIS_DEVICE);
  },
  setItemAsync: (key: string, value: string) =>
    SecureStore.setItemAsync(key, value, ON_THIS_DEVICE),
};

type NativeAuthArgs = { baseURL: string; client: NativeAppClient };

/**
 * Better Auth as an app uses it (decision 985): the same session as a browser's, its cookie kept
 * in the secure store by the Expo plugin and sent as a header, with the app's scheme as its origin
 * and the app named on every call. Two-step and organisations, as the dashboard has them.
 */
export function createNativeAuth({ baseURL, client }: NativeAuthArgs) {
  return createAuthClient({
    baseURL,
    basePath: AUTH_BASE_PATH,
    fetchOptions: { headers: { [NATIVE_APP_HEADER]: nativeAppHeader(client) } },
    plugins: [
      expoClient({
        scheme: NATIVE_APP_SCHEMES[client.app],
        storagePrefix: `mela-${client.app}`,
        storage: sessionStore,
      }),
      twoFactorClient(),
      organizationClient(),
    ],
  });
}

export type NativeAuth = ReturnType<typeof createNativeAuth>;
