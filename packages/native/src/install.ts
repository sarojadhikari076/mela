import type { NativeApp } from '@mela/contracts';
import { File, Paths } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';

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

/**
 * True until a first launch has cleared what the last install left (`clear`) and remembered this
 * install has launched (`remember`, an app's `markLaunched`); false at once on any other launch.
 * Each app says what it clears (decision 994).
 */
export function useClearingTheLastInstall(
  isFirst: boolean,
  clear: () => Promise<void>,
  remember: () => void,
): boolean {
  const [isClearing, setIsClearing] = useState(isFirst);
  // Once a launch, whatever re-renders: a second clearing would sign out whoever just signed in.
  const hasCleared = useRef(false);

  useEffect(() => {
    if (!isFirst || hasCleared.current) {
      return;
    }

    hasCleared.current = true;
    void clear().finally(() => {
      remember();
      setIsClearing(false);
    });
  }, [isFirst, clear, remember]);

  return isClearing;
}
