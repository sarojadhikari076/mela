import type { TwoStepNeed } from '@mela/native/api';
import { useSyncExternalStore } from 'react';

/*
 * Protected work asks for two-step (ADR 0015): the API refuses it with `TWO_FACTOR_REQUIRED` when
 * the account has no authenticator yet, and `TWO_STEP_NEEDED` when it has one and this session
 * hasn't passed it. A refusal can come from any screen's call, so it is held here, outside the
 * screens, and the root layout takes the person to the screen that answers it.
 */

type Listener = () => void;

let current: TwoStepNeed | null = null;
const listeners = new Set<Listener>();

function set(next: TwoStepNeed | null): void {
  if (next !== current) {
    current = next;
    listeners.forEach((listener) => {
      listener();
    });
  }
}

/** Something was refused for want of two-step: the app is to ask for it. */
export function demandTwoStep(need: TwoStepNeed): void {
  set(need);
}

/** The demand was answered, or put off: the app stops asking until something is refused again. */
export function settleTwoStep(): void {
  set(null);
}

/** What the app is to ask the person for now, or null. */
export function useTwoStepDemand(): TwoStepNeed | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    () => current,
  );
}
