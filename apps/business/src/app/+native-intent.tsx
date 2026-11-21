import { appPathForLink } from '../lib/link';

type SystemPath = { path: string; initial: boolean };

/**
 * Every link the phone opens the app with, rewritten to the app's own screen before Expo Router
 * reads it (decision 1002): a dashboard venue page opens the app's screen for it. Never throws, as
 * the docs ask: a link it can't read opens the app where it was.
 */
export function redirectSystemPath({ path }: SystemPath): string {
  try {
    return appPathForLink(path);
  } catch {
    return '/';
  }
}
