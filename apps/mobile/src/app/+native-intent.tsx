import { handleURLCallback } from '@stripe/stripe-react-native';

import { STRIPE_RETURN_URL } from '../features/checkout/stripe-pay';
import { appPathForLink } from '../lib/link';

type SystemPath = { path: string; initial: boolean };

/**
 * Every link the phone opens Mela with, rewritten to the app's own screen before Expo Router reads
 * it (decision 1040). Never throws, as the docs ask: a link it can't read opens Discover.
 *
 * A bank's page sending the buyer back from a 3D Secure check is Stripe's to finish (decision
 * 1063): it goes to `handleURLCallback`, and the app stays where it is, on the checkout and its
 * payment sheet, rather than opening a screen no route draws.
 */
export function redirectSystemPath({ path }: SystemPath): string | null {
  try {
    if (path.startsWith(STRIPE_RETURN_URL)) {
      void handleURLCallback(path).catch(() => undefined);

      return null;
    }

    return appPathForLink(path);
  } catch {
    return '/';
  }
}
