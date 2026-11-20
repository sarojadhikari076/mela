import type { NativeApp } from '@mela/contracts';
import { File, Paths } from 'expo-file-system';

/*
 * iOS keeps an app's Keychain items when the app is deleted, but not its files. So a phone that
 * reinstalls the app would open signed in, with the last install's theme and lock, unless the app
 * notices it's new: no marker among its files means everything in the Keychain is the last
 * install's, to be cleared before anything reads it (decision 994). Android removes both together.
 */

const markerOf = (app: NativeApp) => new File(Paths.document, `.mela-${app}-installed`);

/** The first launch since the app was installed, which inherits nothing from before. */
export function isFirstLaunch(app: NativeApp): boolean {
  try {
    return !markerOf(app).exists;
  } catch {
    return false;
  }
}

/** Remembers that this install has launched, once its first launch has cleared the old. */
export function markLaunched(app: NativeApp): void {
  const marker = markerOf(app);

  if (!marker.exists) {
    marker.create();
  }
}
