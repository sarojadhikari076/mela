import { mkdir, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { test as base, expect, type Locator, type Page } from '@playwright/test';

/**
 * Where the apps are. `pnpm test:e2e` sets these to its own port block, so a run can sit beside a
 * `pnpm dev` instead of evicting it. The defaults are the dev stack's, which is what
 * `pnpm test:e2e:dev` drives.
 */
export const STOREFRONT = process.env.WEB_URL ?? 'http://localhost:3000';
export const DASHBOARD = process.env.DASHBOARD_URL ?? 'http://localhost:3001';
const DOOR_APP = process.env.DOOR_URL ?? 'http://localhost:3002';
export const API = `${process.env.API_URL ?? 'http://localhost:4000'}/v1`;
export const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';
export const MAILPIT_API = `${MAILPIT}/api/v1`;

/** Our own apps, which mark the page once React has hydrated it. Mailpit and Stripe don't. */
const HYDRATED_ORIGINS = new Set([STOREFRONT, DASHBOARD, DOOR_APP]);

/**
 * Waits until React has hydrated the shell and every streamed section has arrived. Typing into a
 * form before hydration is lost, and a section still streaming exists twice for a moment: once
 * hidden, waiting to be swapped in.
 *
 * **It reports the shell, not the page.** `data-hydrated` is set from the root layout, so it turns
 * true as soon as React takes over the chrome, while a route's own client components are still
 * fetching their chunks and have not yet claimed the DOM the server sent. Pressing a control that
 * one of those renders — a grid's row link, a filter, a row menu — needs `followLink` or a
 * `toPass` retry on top of this.
 */
async function untilHydrated(page: Page): Promise<void> {
  if (HYDRATED_ORIGINS.has(new URL(page.url()).origin)) {
    // A section that was abandoned, as by Not found, leaves an empty one behind, so only waiting
    // content counts.
    await page.waitForFunction(
      () =>
        document.readyState === 'complete' &&
        document.documentElement.dataset.hydrated === 'true' &&
        [...document.querySelectorAll('div[hidden][id^="S:"]')].every((segment) =>
          [...segment.children].every(({ tagName }) => tagName === 'TEMPLATE'),
        ),
    );
    // Loaded means the route's own chunks have arrived; idle means React has finished hydrating
    // them. On CI's slower runners a press in between was lost (decision 1144). Capped, since a
    // page that animates is never idle.
    await page
      .evaluate(
        () =>
          new Promise<void>((resolve) => {
            requestIdleCallback(
              () => {
                resolve();
              },
              { timeout: 2_000 },
            );
          }),
      )
      .catch((error: unknown) => {
        // A redirect while waiting means the page has moved on; whatever acts next waits again.
        if (!String(error).includes('Execution context was destroyed')) {
          throw error;
        }
      });
  }
}

/**
 * Every test fails on an uncaught page error, such as a hydration mismatch. Loading or reloading a
 * page waits for hydration, so a test never acts before the page can respond.
 */
export const test = base.extend<{ noPageErrors: undefined }>({
  page: async ({ page }, provide) => {
    const goto = page.goto.bind(page);
    const reload = page.reload.bind(page);

    page.goto = async (...args) => {
      const response = await goto(...args);

      await untilHydrated(page);

      return response;
    };
    page.reload = async (...args) => {
      const response = await reload(...args);

      await untilHydrated(page);

      return response;
    };
    await provide(page);
  },
  noPageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];

      page.on('pageerror', ({ message }) => {
        // React's development-only timing can throw this during a redirect. Production has none.
        if (!message.includes('cannot have a negative time stamp')) {
          errors.push(message);
        }
      });
      await use(undefined);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
export type { Page };

/** The shared local account from `pnpm db:seed`, so anyone can see what these tests create. */
export const ADMIN = { email: 'admin@mela.com' };
export const FINANCE = { email: 'finance@mela.com' };
export const SEEDED_ORGANIZATION = { name: 'Riverside Events', slug: 'riverside-events' };

export const STORAGE_STATE = '.playwright/admin.json';

/** Only for journeys that need someone new, such as creating a first organisation. */
export const NEW_ORGANISER_STATE = '.playwright/new-organiser.json';
export const NAME = 'Playwright Organiser';

export function organiserEmail(): string {
  const email = process.env.E2E_EMAIL;

  if (!email) {
    throw new Error('E2E_EMAIL is not set');
  }

  return email;
}

/** Unique per run, because the web address it produces is unique across the platform. */
export function organizationName(): string {
  return `Riverside ${organiserEmail().replace(/\D/g, '')}`;
}

/** The first of the sidebar's two pickers. Pass the phone drawer to look inside it. */
export const organizationPicker = (scope: Page | Locator) =>
  scope.locator('[data-slot="autocomplete-trigger"]').first();

/** The create form's steps: Details, Date and place, Sales rules. */
const STEP_LIMIT = 3;

/** Types into a segmented date field: day, month, year, hour, minute. */
export async function fillDateTime(page: Page, label: string, digits: string) {
  await page.getByRole('group', { name: label }).getByRole('spinbutton').first().click();
  await page.keyboard.type(digits);
}

/**
 * Everything a draft needs, across the create form's first two steps. It stops on **Date and
 * place**, because that is where the timezone is and a test that changes it needs to still be
 * there; `submitEvent` walks the rest.
 */
export async function fillEvent(page: Page, name: string) {
  await page.getByLabel('Event name').fill(name);
  await page.getByRole('main').getByRole('button', { name: 'Next' }).click();
  // The step swaps a beat after the press, and these fields live in the one that arrives.
  await expect(page.getByText('Step 2 of 3', { exact: true })).toBeVisible();
  await fillDateTime(page, 'Starts', '020720271900');
  await fillDateTime(page, 'Ends', '040720272200');
  // A name Mela doesn't know is a new venue, which asks its address and one city.
  await page.getByRole('combobox', { name: 'Venue' }).fill('Riverside Park');
  await page.keyboard.press('Escape');
  await page.getByLabel('Address').fill('1 River Road');
  await page.getByRole('combobox', { name: /^City/ }).fill('Bristol');
  await page.keyboard.press('Escape');
}

/**
 * Next until the last step, then Create draft, then closes the first-ticket sheet a new event
 * opens with, so a test goes on from the event's page.
 *
 * **Each pass waits for the footer to change before asking for another Next.** `isVisible` is a
 * question about this instant and does not retry, so without the wait the loop reads the step it
 * has just left and presses Next a second time.
 */
export async function submitEvent(page: Page) {
  const main = page.getByRole('main');
  const create = main.getByRole('button', { name: 'Create draft' });
  const step = page.getByText(/^Step \d of \d$/);

  for (let pass = 0; pass < STEP_LIMIT && !(await create.isVisible()); pass += 1) {
    const before = await step.innerText();

    await main.getByRole('button', { name: 'Next' }).click();
    await expect(create.or(step.filter({ hasNotText: before }))).toBeVisible();
  }

  await create.click();

  const firstTicket = page.getByRole('dialog', { name: 'Add your first ticket' });

  await expect(firstTicket).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(firstTicket).toBeHidden();
  // Closing it drops `?new=1`, so a second tab opened on this address doesn't open it again.
  await expect(page).not.toHaveURL(/new=1/);
}

export async function createEvent(page: Page, name: string) {
  await page.goto('/events/new');
  await fillEvent(page, name);
  await submitEvent(page);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

/** Picks an option from a filter above a list, which waits for the page to hydrate first. */
export async function chooseFilter(page: Page, label: string, option: string) {
  const filter = page.getByRole('button', { name: new RegExp(label) });

  await expect(async () => {
    await filter.click();
    await expect(page.getByRole('option', { name: option, exact: true })).toBeVisible({
      timeout: 1_000,
    });
  }).toPass();
  await page.getByRole('option', { name: option, exact: true }).click();
}

/**
 * Opens a row's menu, pressing again until it shows `item`, and chooses it. The same window as a
 * tab's: a row menu is the route's own client component, so the first press can be lost.
 */
export async function chooseFromMenu(page: Page, menu: string, item: string) {
  // Exact, so "Paid" is not also "Not paid".
  const option = page.getByRole('menuitem', { name: item, exact: true });

  await expect(async () => {
    await page.getByRole('button', { name: menu }).click();
    await expect(option).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await option.click();
}

/**
 * Adds one `name` on an event page, pressing again only while its count hasn't moved. The stepper
 * is the route's own client component, so a press can land before it has hydrated (see
 * `untilHydrated`) and is lost: the count stays at nought and Continue never appears. Reading the
 * count before each retry means a press that was only slow is never doubled.
 */
export async function addOne(scope: Page | Locator, name: string) {
  const counter = scope
    .locator('[aria-live="polite"]')
    .filter({ hasText: new RegExp(`^${name.replaceAll(/[$()*+.?[\\\]^{|}]/g, '\\$&')}: \\d+$`) });
  const count = async () => Number(/\d+$/.exec((await counter.textContent()) ?? '')?.[0]);
  const wanted = (await count()) + 1;

  await expect(async () => {
    if ((await count()) < wanted) {
      await scope.getByRole('button', { name: `One more ${name}`, exact: true }).click();
    }

    await expect(counter).toHaveText(`${name}: ${String(wanted)}`, { timeout: 1_000 });
  }).toPass();
}

/**
 * Clicks a link and waits for the page to actually leave, pressing again if it did not.
 *
 * A link inside a client component is a real `<a href>` in the server's HTML long before
 * `next/link` has mounted and claimed it, and a click in that window is lost rather than slow:
 * React's delegated listener at the root suppresses the browser's own navigation, and the Link
 * handler that should have taken its place does not exist yet. Nothing moves, and nothing retries.
 *
 * `data-hydrated` cannot close that window, because it reports the shell (see `untilHydrated`):
 * the mark can be set, and a click land, well before a row's own Link has mounted.
 */
export async function followLink(page: Page, link: Locator) {
  const from = page.url();

  await expect(async () => {
    if (page.url() === from) {
      await link.click({ timeout: 2_000 });
    }

    await page.waitForURL((url) => url.href !== from, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

/**
 * One of an event's pages from the sidebar (decision 890): its section under the event select,
 * then the page's tab when the section holds several, such as Tickets › Capacity.
 */
export async function openEventTab(page: Page, tab: string, subpage?: string) {
  await page
    .getByRole('navigation', { name: 'Event pages' })
    .getByRole('link', { name: tab, exact: true })
    .click();

  if (subpage) {
    await page
      .getByRole('navigation', { name: `${tab} pages` })
      .getByRole('link', { name: subpage, exact: true })
      .click();
  }
}

/** Opens a seeded event from its card, as an organiser would. */
export async function openEvent(page: Page, name: string) {
  await page.goto('/events');
  await followLink(page, page.getByRole('link', { name, exact: true }));
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

type SignInArgs = { email: string };

/**
 * Signs in on the dashboard by the code emailed to a seeded person (ADR 0015): nobody has a
 * password. Holds the address's lock, because the seeded staff are shared by workers running side
 * by side and a new code replaces the one before it.
 */
export async function signIn(page: Page, { email }: SignInArgs) {
  await page.goto('/sign-in');
  await signInByEmail(page, email);
  await expect(page).toHaveURL('/');
}

/**
 * Ticks the box an age-limited event asks at checkout (decision 553): the seeded Moonlight Jazz
 * Night and Riverside Festival are 18+, so every ticket bought there asks, whatever its own age.
 * Safe to call twice, and on an event that doesn't ask, where it does nothing.
 */
export async function confirmAge(page: Page) {
  const asked = page.getByText(/Everyone in this order will be \d+ or over/);

  if ((await asked.count()) === 0) {
    return;
  }

  if (!(await page.getByRole('checkbox', { name: /Everyone in this order will be/ }).isChecked())) {
    await asked.click();
  }
}

/**
 * Texts, read from Mailpit: without a gateway an SMS reaches it as an email to
 * `<number>@sms.localhost` (decision 455). Shared by the specs that read a texted code.
 */
type Mailbox = { messages: { ID: string }[] };
type Message = { Text: string };

async function textsTo(page: Page, address: string): Promise<string[]> {
  const box = (await page.request
    .get(`${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${address}"`)}`)
    .then((response) => response.json())) as Mailbox;

  return Promise.all(
    box.messages.map(async ({ ID }) => {
      const message = (await page.request
        .get(`${MAILPIT_API}/message/${ID}`)
        .then((response) => response.json())) as Message;

      return message.Text.trim();
    }),
  );
}

/** Waits for a text to this address that `pattern` matches, and returns its first group. */
export async function readText(page: Page, address: string, pattern: RegExp): Promise<string> {
  let found = '';

  await expect(async () => {
    const match = (await textsTo(page, address))
      .map((text) => pattern.exec(text))
      .find((result) => result !== null);

    if (!match?.[1]) {
      throw new Error(`No SMS to ${address} matching ${String(pattern)} yet`);
    }

    found = match[1];
  }).toPass({ timeout: 20_000 });

  return found;
}

/**
 * The six digits at the front of the newest email to `address` whose subject carries one, read
 * from Mailpit: a sign-in code's subject opens with it (ADR 0015), in either language. Waiting for
 * it also proves the outbox, the worker and delivery all ran (decision 761).
 */
export async function emailedCode(page: Page, address: string): Promise<string> {
  let code = '';

  await expect(async () => {
    const search = await page.request.get(
      `${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${address}"`)}`,
    );
    const { messages } = (await search.json()) as { messages: { Subject: string }[] };

    // Newest first, and only a sign-in code's subject starts with its digits.
    code = messages.map(({ Subject }) => /^(\d{6}) /.exec(Subject)?.[1]).find(Boolean) ?? '';
    expect(code).not.toBe('');
  }).toPass({ timeout: 20_000 });

  return code;
}

/**
 * Types the six digits into the dashboard's code boxes, which send themselves on the last one, or
 * the storefront's, which do the same and also have a button.
 */
export async function typeCode(page: Page, code: string): Promise<void> {
  await page
    .getByRole('textbox', { name: /6-digit code|^Code$|६ अङ्कको कोड|^कोड$/ })
    .first()
    .click();
  await page.keyboard.type(code);
}

/**
 * Signs in on the dashboard's sign-in or sign-up page, already open, by a code emailed to a
 * seeded or new address. Locked by address, and starting from an empty inbox, so the code read is
 * the one this press made. A name step, which only a new account has, is left to the caller.
 */
export async function signInByEmail(page: Page, address: string): Promise<void> {
  await withLock(address, async () => {
    await clearTexts(page, address);
    await page.getByRole('textbox', { name: 'Email' }).fill(address);
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await typeCode(page, await emailedCode(page, address));
  });
}

/** Clears what earlier runs texted this address, so a code read next is this run's. */
export async function clearTexts(page: Page, address: string): Promise<void> {
  await page.request.delete(`${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${address}"`)}`);
}

/** How long a spec may hold an address's or number's lock before another treats it as abandoned. */
const NUMBER_LOCK_STALE_MS = 240_000;
const NUMBER_LOCK_POLL_MS = 500;

/**
 * One spec at a time signs in as a given address or number. Specs run side by side in separate
 * workers, a new code replaces the one before it, and a seeded number gets one code a minute, so
 * two specs signing in as the same person at once would spend each other's codes or clear each
 * other's mail. A directory is the lock, because `mkdir` either makes it or fails, in one step,
 * across processes.
 */
export async function withLock<T>(who: string, work: () => Promise<T>): Promise<T> {
  const lock = path.join(os.tmpdir(), `mela-e2e-${who.replaceAll(/\W/g, '_')}.lock`);

  for (;;) {
    try {
      await mkdir(lock);
      break;
    } catch {
      const held = await stat(lock).catch(() => null);

      if (held && Date.now() - held.mtimeMs > NUMBER_LOCK_STALE_MS) {
        await rm(lock, { recursive: true, force: true });
      }

      await new Promise((resolve) => {
        setTimeout(resolve, NUMBER_LOCK_POLL_MS);
      });
    }
  }

  try {
    return await work();
  } finally {
    await rm(lock, { recursive: true, force: true });
  }
}

/**
 * Proves a Nepali mobile on a family page's gate (doc 22, P2), in Nepali, with the code texted to
 * it, holding the number's lock. A code that doesn't come, because the number had one in the last
 * minute, is asked for again once the minute is up; a code that was refused is too.
 */
export async function proveFamilyNumber(page: Page, mobile: string): Promise<void> {
  const inbox = `977${mobile}@sms.localhost`;
  const codeField = page.getByLabel('SMS को कोड');

  await withLock(mobile, async () => {
    await expect(async () => {
      if (await codeField.isVisible()) {
        await page.getByRole('button', { name: 'अर्को नम्बर प्रयोग गर्नुहोस्' }).click();
      }

      await clearTexts(page, inbox);
      await page.getByLabel('मोबाइल नम्बर').fill(mobile);
      await page.getByRole('button', { name: 'मलाई कोड SMS गर्नुहोस्' }).click();
      await expect(codeField).toBeVisible();
      await codeField.fill(await readText(page, inbox, /^(\d{6}) /));
      await expect(codeField).toBeHidden({ timeout: 10_000 });
    }).toPass({ intervals: [65_000], timeout: 200_000 });
  });
}
