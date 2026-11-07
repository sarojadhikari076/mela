import { afterAll, afterEach, beforeAll } from 'vitest';

import { server } from './msw';

import '../src/app/globals.css';

/**
 * Doc 18's Phase 5, item 5.
 *
 * The stylesheet is imported because `toBeVisible` asks the browser, and the browser answers from
 * computed styles: a HeroUI component with no CSS has no `display`, and `sr-only` text would read
 * as visible when the whole point of it is that it is not. Tailwind 4 compiles it through the
 * PostCSS plugin the app already configures, so this is the same CSS a buyer gets.
 *
 * msw is strict on purpose: a request no handler names fails the test rather than reaching the
 * network. A component that asks for something unexpected is a component doing something nobody
 * wrote a test for.
 *
 * The setting is `onUnhandledFrame` and not `onUnhandledRequest`: msw 3 covers WebSocket
 * connections as well as requests, so both are "frames". The old name type-checks nowhere and
 * silently does nothing, which is worth knowing before writing it from memory.
 */
beforeAll(async () => {
  await server.start({ onUnhandledFrame: 'error', quiet: true });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(async () => {
  await server.stop();
});
