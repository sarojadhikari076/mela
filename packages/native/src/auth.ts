import { expoClient } from '@better-auth/expo/client';
import {
  AUTH_BASE_PATH,
  NATIVE_APP_HEADER,
  NATIVE_APP_SCHEMES,
  nativeAppHeader,
  type NativeAppClient,
} from '@mela/contracts';
import {
  emailOTPClient,
  multiSessionClient,
  organizationClient,
  phoneNumberClient,
  twoFactorClient,
} from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';

import { ON_THIS_DEVICE } from './device-store';

/** The session never leaves this phone (decision 981). */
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
 * and the app named on every call. Two-step, organisations and several accounts on one phone, as
 * the dashboard has them (decision 991): the plugin keeps each account's signed copy beside the
 * session cookie, so the Expo plugin stores those too. The emailed code confirms a new account's
 * address, as signing up on the web does (decisions 761, 1022), and signs a buyer in to Mela, as a
 * texted code does (decision 1034).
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
      multiSessionClient(),
      emailOTPClient(),
      phoneNumberClient(),
    ],
  });
}

export type NativeAuth = ReturnType<typeof createNativeAuth>;
