import { readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Doc 18's Phase 1 guardrail for page states, and doc 11's definition of done: **every state
 * handled — empty, loading, error.**
 *
 * Two rules, because the two files are not the same kind of thing:
 *
 * - **`loading.tsx` belongs to the page.** It is the shape of that page, so it cannot be shared:
 *   a list's skeleton above a form is a lie about what is coming. A page that reads from the API
 *   on the server needs one, or the shell sits empty while it waits.
 * - **`error.tsx` belongs to the layout.** It should be as high as it can be while still leaving
 *   the person somewhere to go, which is why there is one inside the app shell and one inside the
 *   platform console rather than fifty next to the pages. Nesting does the rest.
 *
 * The exemptions are pages that read nothing on the server — a form, a static screen — where a
 * skeleton would flash for no reason. Each says so, and a stale exemption fails, so a page that
 * grows a server read tells you to delete its line.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = join(HERE, 'app');

/**
 * Page directories with no `loading.tsx`, and why. A page belongs here when it renders without
 * waiting on the API: there is nothing to wait for, so there is nothing to promise.
 */
const WITHOUT_LOADING: Record<string, string> = {
  '(auth)/sign-in': 'A form. Nothing is read before it draws.',
  '(auth)/sign-in/verify': 'A code field, with the challenge already in the session.',
  '(auth)/sign-up': 'A form, with the provider buttons rendered statically beside it.',
  '(auth)/forgot-password': 'One address field, which answers the same way for any address.',
  '(add-account)/add-account': 'The sign-in form again, for another account beside this one.',
  '(add-account)/add-account/verify': 'The code field again, for the account being added.',
  '(password)/reset-password': 'A form, with the token in the URL fragment.',
  '(invite)/invite':
    'Reads its preview in the browser from a fragment token, so the server has nothing to wait ' +
    'for. Doc 18 open question 8 is about moving that read, and the loading state comes with it.',
  '(setup)/organizations/new': 'A form, shown when somebody has no organisation yet.',
  '(mine)/mine':
    'Reads only the signed-in account, which its layout has already read for the request. ' +
    'Its functions come with A3, and a loading state with them.',
  '(setup)/switch/confirm':
    'One button, naming teams from the account the layout has already read, so nothing is left to wait for.',
  '(app)/events/new': 'The event form, with nothing to read until it is saved.',
  '(app)/bad-request': 'A static screen explaining a bad link.',
  '(platform)/platform/two-step':
    'A static screen asking for a second step, from the account the layout has already read.',
  '(app)/events/[eventSlug]/(detail)/preview':
    'An iframe of the storefront. The frame draws immediately and the page inside it has its own ' +
    'loading state, so a skeleton here would cover a working preview.',
};

/**
 * `@crumbs` is a parallel route slot holding the breadcrumb for a page, not a page. It streams
 * beside the page it names and its own fallback is `default.tsx`, so a `loading.tsx` would put a
 * skeleton in the header bar on every navigation.
 */
const CRUMBS = '@crumbs';

/** A layout that must carry an `error.tsx`, with what the person still has if one fires. */
const ERROR_BOUNDARIES: Record<string, string> = {
  '.': 'The root, outside every shell: catches the sign-in pages and the shell itself.',
  '(app)': 'Inside the app shell, so the sidebar stays and a broken page strands nobody.',
  '(platform)/platform': 'Inside the console, so whoever is on call keeps its navigation.',
};

function directoriesWith(file: string, dir = APP): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);

    if (!statSync(path).isDirectory()) {
      return [];
    }

    const here = readdirSync(path).includes(file) ? [relative(APP, path)] : [];

    return [...here, ...directoriesWith(file, path)];
  });
}

describe('dashboard page states', () => {
  const pages = directoriesWith('page.tsx').filter((path) => !path.split('/').includes(CRUMBS));
  const loading = new Set(directoriesWith('loading.tsx'));
  const errors = new Set([
    ...(readdirSync(APP).includes('error.tsx') ? ['.'] : []),
    ...directoriesWith('error.tsx'),
  ]);

  it('finds the pages it should be judging', () => {
    expect(pages.length).toBeGreaterThan(35);
    expect(pages).toContain('(app)/orders');
  });

  it('leaves the breadcrumb slots out of it', () => {
    // If `@crumbs` ever stops being a slot, this fails and the rule above needs rethinking.
    expect(directoriesWith('page.tsx').some((path) => path.includes(CRUMBS))).toBe(true);
  });

  it('gives every page a loading state, or a reason it needs none', () => {
    const missing = pages
      .filter((path) => !loading.has(path))
      .filter((path) => !(path in WITHOUT_LOADING));

    expect(missing.sort()).toEqual([]);
  });

  it('keeps no exemption the page has stopped needing', () => {
    const stale = Object.keys(WITHOUT_LOADING).filter(
      (path) => loading.has(path) || !pages.includes(path),
    );

    expect(stale.sort()).toEqual([]);
  });

  it('gives every exemption a reason worth reading', () => {
    const thin = Object.entries(WITHOUT_LOADING)
      .filter(([, reason]) => reason.length < 25)
      .map(([path]) => path);

    expect(thin).toEqual([]);
  });

  it('puts an error boundary inside every shell', () => {
    const missing = Object.keys(ERROR_BOUNDARIES).filter((path) => !errors.has(path));

    expect(missing.sort()).toEqual([]);
  });

  it('leaves every page under an error boundary', () => {
    const covered = (page: string): boolean =>
      [...errors].some((at) => at === '.' || page === at || page.startsWith(`${at}/`));

    expect(pages.filter((page) => !covered(page))).toEqual([]);
  });
});
