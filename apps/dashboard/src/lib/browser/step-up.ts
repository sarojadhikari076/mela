import type { StepUpKind } from '../step-up-kind';

type Listener = (kind: StepUpKind) => void;

const listeners = new Set<Listener>();

/**
 * Asks whichever shell is on screen to open the step-up sheet (ADR 0015). Nothing happens outside
 * one: the refused form still says why.
 */
export function requestStepUp(kind: StepUpKind): void {
  for (const listener of listeners) {
    listener(kind);
  }
}

/** For the sheet's host: called on each request, until the returned function is called. */
export function onStepUpRequest(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}
