import { THEME } from '@mela/native/appearance';
import { isFirstLaunch, markLaunched } from '@mela/native/install';
import { deleteEveryAccountDatabase } from '@mela/native/vault';
import { useEffect, useState } from 'react';

import { LOCK_SETTINGS } from './app-lock';
import { PHONE } from './phone';
import { PUSH_SETTINGS } from './push-offer';
import { APP, auth } from './session';

/** Read once as the app starts: whether this is the first launch since it was installed. */
export const IS_FIRST_LAUNCH = isFirstLaunch(APP);

/**
 * What the last install left in the Keychain goes before anything reads it (decision 994): its
 * session, signed out on the API too, and the theme, lock and push offer it chose. Its databases went with
 * the app's files, so their keys open nothing; any files left are deleted all the same.
 */
async function clearTheLastInstall(): Promise<void> {
  deleteEveryAccountDatabase(APP);
  await Promise.allSettled([
    auth.signOut(),
    PHONE.forget(THEME),
    ...[...LOCK_SETTINGS, ...PUSH_SETTINGS].map((name) => PHONE.forget(name)),
  ]);
}

/** True until a first launch has cleared the last install; false at once on any other. */
export function useClearingTheLastInstall(): boolean {
  const [isClearing, setIsClearing] = useState(IS_FIRST_LAUNCH);

  useEffect(() => {
    if (!IS_FIRST_LAUNCH) {
      return;
    }

    void clearTheLastInstall().finally(() => {
      markLaunched(APP);
      setIsClearing(false);
    });
  }, []);

  return isClearing;
}
