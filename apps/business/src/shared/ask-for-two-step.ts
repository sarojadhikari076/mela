import { useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';

import { mustPassTwoStepNow } from '../lib/two-step';

import { useCurrentSession } from './session';
import { demandTwoStep, settleTwoStep, useTwoStepDemand } from './two-step-demand';

/**
 * Takes the person to the screen that answers two-step (ADR 0015), over whichever screen they are
 * on: setting up the authenticator where the API refused with `TWO_FACTOR_REQUIRED`, its code
 * where it refused with `TWO_STEP_NEEDED`, and its code at once after a code signed in an account
 * whose role needs it and which has an authenticator already, rather than at the first refusal.
 * Mounted once, in the root layout.
 */
export function useAskForTwoStep(): void {
  const router = useRouter();
  const segments = useSegments();
  // Navigating before the root layout has mounted is refused, so wait until it has a key.
  const isReady = Boolean(useRootNavigationState().key);
  const { user } = useCurrentSession();
  const demand = useTwoStepDemand();
  const mustPass = user !== null && mustPassTwoStepNow(user);
  const here = segments.join('/');

  useEffect(() => {
    if (mustPass) {
      demandTwoStep('verify');
    }
  }, [mustPass]);

  useEffect(() => {
    if (!isReady || demand === null) {
      return;
    }

    const screen = demand === 'setup' ? 'two-step' : 'verify-two-step';

    // The setup page is an ordinary page, so it needs no settling by leaving it: the demand is
    // met by being there. The code's sheet settles itself as it closes.
    if (here !== screen) {
      router.push(`/${screen}`);
    }

    if (demand === 'setup') {
      settleTwoStep();
    }
  }, [demand, here, isReady, router]);
}
