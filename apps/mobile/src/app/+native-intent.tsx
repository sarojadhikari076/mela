import { appPathForLink } from '../lib/link';

type SystemPath = { path: string; initial: boolean };

/**
 * Every link the phone opens Mela with, rewritten to the app's own screen before Expo Router reads
 * it (decision 1040). Never throws, as the docs ask: a link it can't read opens Discover.
 */
export function redirectSystemPath({ path }: SystemPath): string {
  try {
    return appPathForLink(path);
  } catch {
    return '/';
  }
}
