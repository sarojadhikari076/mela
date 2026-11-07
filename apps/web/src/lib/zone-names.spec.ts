import { formatDateTime } from '@ticketpulse/i18n';
import { describe, expect, it } from 'vitest';

/**
 * The same assertions as `packages/i18n/src/format.spec.ts`, run in a real Chromium.
 *
 * **Why the same strings are written out twice.** `formatDateTime` asks `Intl` for a zone's short
 * name, and the answer comes from whichever ICU the runtime was built with. Node's says `GMT` for
 * `Europe/London` in winter and Chromium's says `GMT+0` — the one case in six where they differ,
 * and enough to make React throw away a table it had just hydrated. That is what happened when
 * the event's Orders list moved into the query cache: a row formatted by the server and formatted
 * again by the browser has to produce the same characters.
 *
 * `format.ts` normalises the zero offset so they do. One spec cannot prove that, because a spec
 * can only see its own runtime: this file is the other half, and the two together are what fail
 * if a Node or a Chromium upgrade moves either spelling again.
 *
 * It lives in `apps/web` because that is the only project with browser mode. It is not about the
 * storefront.
 */
describe('a zone name, in a browser', () => {
  it.each([
    ['2026-10-31T13:44:00.000Z', 'Europe/London', '31 Oct 2026, 13:44 GMT'],
    ['2026-07-01T12:00:00.000Z', 'Europe/London', '1 Jul 2026, 13:00 BST'],
    ['2026-07-01T12:00:00.000Z', 'Europe/Paris', '1 Jul 2026, 14:00 CEST'],
    ['2026-01-15T12:00:00.000Z', 'America/New_York', '15 Jan 2026, 07:00 GMT-5'],
    ['2026-07-01T12:00:00.000Z', 'Asia/Kolkata', '1 Jul 2026, 17:30 GMT+5:30'],
    ['2026-07-01T12:00:00.000Z', 'UTC', '1 Jul 2026, 12:00 UTC'],
  ])('spells %s in %s as the server does', (instant, timeZone, expected) => {
    expect(formatDateTime(instant, { timeZone })).toBe(expected);
  });
});
