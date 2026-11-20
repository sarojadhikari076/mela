import type { NativeApp } from '@mela/contracts';
import * as SecureStore from 'expo-secure-store';

/**
 * Kept in the Keychain or Keystore, readable only while the phone is unlocked and never restored
 * to another device from a backup (decision 981).
 */
export const ON_THIS_DEVICE: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/** A setting that belongs to this phone rather than to the account, read before the first frame. */
export type DeviceStore = {
  read: (name: string) => string | null;
  write: (name: string, value: string) => void;
  /** Gone, as on the first launch after an install, which shouldn't find the last one's (994). */
  forget: (name: string) => Promise<void>;
};

/**
 * Settings this phone keeps for an app, such as its theme or its lock (decision 990): next to the
 * session, under the same prefix, so one app never reads another's.
 */
export function deviceStore(app: NativeApp): DeviceStore {
  const key = (name: string) => `mela-${app}_${name}`;

  return {
    read: (name) => SecureStore.getItem(key(name), ON_THIS_DEVICE),
    write: (name, value) => {
      SecureStore.setItem(key(name), value, ON_THIS_DEVICE);
    },
    forget: (name) => SecureStore.deleteItemAsync(key(name), ON_THIS_DEVICE),
  };
}
