import { THEME } from '@mela/native/appearance';
import {
  isFirstLaunch,
  markLaunched,
  useClearingTheLastInstall as useClearing,
} from '@mela/native/install';
import { PUSH_SETTINGS } from '@mela/native/push';
import { deleteEveryAccountDatabase } from '@mela/native/vault';

import { PHONE } from './phone';
import { APP, auth } from './session';

/** Read once as the app starts: whether this is the first launch since it was installed. */
export const IS_FIRST_LAUNCH = isFirstLaunch(APP);

/**
 * A reinstall starts clean (decision 994): the Keychain's last session is signed out on the API
 * and its theme and push offer forgotten. Its database went with the app's files; any left are
 * deleted too.
 */
const startClean = async () => {
  deleteEveryAccountDatabase(APP);
  await Promise.allSettled([
    auth.signOut(),
    PHONE.forget(THEME),
    ...PUSH_SETTINGS.map((name) => PHONE.forget(name)),
  ]);
};

const launched = () => {
  markLaunched(APP);
};

/** True until a first launch has started clean; false at once on any other. */
export const useClearingTheLastInstall = () => useClearing(IS_FIRST_LAUNCH, startClean, launched);
