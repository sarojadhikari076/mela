import { setupWorker } from 'msw/browser';

/**
 * Doc 18's Phase 5, item 5. The one worker every component test shares.
 *
 * It starts with **no handlers**, because a component test should say what it expects the network
 * to do: a test that needs the promo endpoint names it, and a test that needs none would fail if
 * a component asked anyway. `test/setup.ts` sets `onUnhandledRequest: 'error'` for exactly that.
 */
export const server = setupWorker();
