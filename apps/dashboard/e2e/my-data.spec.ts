import { expect, MAILPIT_API, STOREFRONT, test, type Page } from './support';

/**
 * A buyer in the seed, so the export has orders in it rather than an empty shell. The seed builds
 * these from `FIRST_NAMES[index % …]` with no randomness (`apps/api/src/seed/orders.ts`), so it is
 * stable. If this ever stops existing, those name lists were reordered.
 */
const BUYER = 'priya.okafor.15@example.com';

type Mailbox = { messages: { ID: string; Subject: string }[] };

const inboxFor = (page: Page, to: string) =>
  page.request
    .get(`${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${to}" subject:"Mela code"`)}`)
    .then((response) => response.json() as Promise<Mailbox>);

/** Which code emails this address already has, to be read **before** asking for another. */
async function codesAlreadySent(page: Page, to: string): Promise<Set<string>> {
  return new Set((await inboxFor(page, to)).messages.map(({ ID }) => ID));
}

/**
 * Reads the real email, which also proves the outbox, the worker and delivery all ran.
 *
 * Identified by message id against a set taken before the request, **not** by timestamp. Every
 * code email to one address has the same recipient and a subject that is only the code, and
 * `.env.e2e` gives a run its own database, Redis and buckets but **not** its own Mailpit (doc 20).
 * So the two tests here that ask the same seeded buyer for a code — a copy and an erasure — are
 * indistinguishable by anything but identity. A time window lets the erasure read the copy's code,
 * which the server refuses because a code is spent once and scoped to what it was asked for: a
 * clock race that fails only when the tests before it run quickly.
 */
async function codeFor(page: Page, to: string, sent: ReadonlySet<string>): Promise<string> {
  let code = '';

  await expect(async () => {
    const fresh = (await inboxFor(page, to)).messages.find(({ ID }) => !sent.has(ID));

    if (!fresh) {
      throw new Error('No new code email for this address since the request');
    }

    code = fresh.Subject.slice(0, 6);
    expect(code).toHaveLength(6);
  }).toPass({ timeout: 20_000 });

  return code;
}

test('a buyer downloads everything held about them', async ({ page }) => {
  await page.goto(`${STOREFRONT}/my-data`);

  await page.getByLabel('Email address').fill(BUYER);

  const alreadySent = await codesAlreadySent(page, BUYER);

  await page.getByRole('button', { name: 'Email me a code' }).click();

  // The same words whatever the address is, so nobody can test who has bought what.
  await expect(page.getByText(BUYER)).toBeVisible();

  // The code opens the page, which then offers both halves (decision 869).
  await page.getByLabel('Your code').fill(await codeFor(page, BUYER, alreadySent));
  // Fails here, saying the code was refused, rather than timing out on a download that is never
  // coming.
  await expect(page.getByRole('heading', { name: 'Download a copy' })).toBeVisible();

  const download = page.waitForEvent('download');

  await page.getByRole('button', { name: 'Download', exact: true }).click();

  const file = await download;

  expect(file.suggestedFilename()).toBe('my-mela-data.json');

  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];

  for await (const chunk of stream) {
    chunks.push(chunk as Buffer);
  }

  const data = JSON.parse(Buffer.concat(chunks).toString()) as {
    email: string;
    orders: { code: string; email: string; tickets: unknown[] }[];
  };

  expect(data.email).toBe(BUYER);
  expect(data.orders.length).toBeGreaterThan(0);
  expect(data.orders.every((order) => order.email === BUYER)).toBe(true);

  // By role, because the words are deliberately in the page twice: the paragraph a reader sees,
  // and the polite live region that announces it (decision 379). A live region has to be mounted
  // before its text arrives to be spoken, so it cannot be the visible element here, and
  // `getByText` matches both.
  await expect(page.getByRole('paragraph').filter({ hasText: 'Downloaded' })).toBeVisible();
});

test('an address nobody has heard of is told the same thing, and gets nothing', async ({
  page,
}) => {
  const stranger = `nobody-${Date.now()}@example.com`;

  await page.goto(`${STOREFRONT}/my-data`);
  await page.getByLabel('Email address').fill(stranger);
  await page.getByRole('button', { name: 'Email me a code' }).click();

  await expect(page.getByText(stranger)).toBeVisible();

  const search = await page.request.get(
    `${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${stranger}"`)}`,
  );
  const { messages } = (await search.json()) as { messages: unknown[] };

  expect(messages).toHaveLength(0);
});

/**
 * With `validationBehavior` left at its default, React Aria hands validation to the browser and
 * the resolver's message is never rendered: an empty or malformed address simply does nothing.
 * Asserting the message is what proves the form says what is wrong.
 */
test('says what is wrong with an address instead of doing nothing', async ({ page }) => {
  const problem = page.getByText('Enter an email address like you@example.com');

  await page.goto(`${STOREFRONT}/my-data`);

  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(problem).toBeVisible();

  await page.getByLabel('Email address').fill('not-an-email');
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(problem).toBeVisible();

  // Still on the first step, because nothing was sent.
  await expect(page.getByLabel('Your code')).toBeHidden();
});

/**
 * Last in the file on purpose, and the only test that erases anybody: Playwright runs a file's
 * tests in order in one worker, and this takes the buyer the first test reads. `pnpm test:e2e`
 * builds a fresh database every run, so it costs nothing there.
 *
 * **`pnpm test:e2e:dev` is the exception, and it writes to the development database:** running
 * this spec that way really does erase this buyer from the owner's data, until `pnpm db:reset`.
 */
test('a buyer asks to be forgotten, and the money stays', async ({ page }) => {
  await page.goto(`${STOREFRONT}/my-data`);
  await page.getByLabel('Email address').fill(BUYER);

  // Taken before each request, so a code read below cannot be an earlier one (see `codeFor`).
  const beforeAccess = await codesAlreadySent(page, BUYER);

  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByText(BUYER)).toBeVisible();
  await page.getByLabel('Your code').fill(await codeFor(page, BUYER, beforeAccess));

  // The code that opened the page can't erase anything (decision 319), so deleting asks for its
  // own, as the sheet opens (decision 869).
  const beforeErasure = await codesAlreadySent(page, BUYER);

  await page.getByRole('button', { name: 'Delete my data' }).click();

  const sheet = page.getByRole('alertdialog', { name: 'Delete your data?' });

  // What they are agreeing to, before they have typed anything.
  await expect(sheet.getByText('Orders keep their totals and payments')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Delete my data' })).toBeDisabled();
  await expect(sheet).toBeInViewport({ ratio: 1 });
  await sheet.getByLabel('Your code').fill(await codeFor(page, BUYER, beforeErasure));
  await sheet.getByRole('button', { name: 'Delete my data' }).click();

  await expect(page.getByText('You’ve been erased')).toBeVisible();
  await expect(page.getByText('are gone from')).toContainText('order');
  await expect(page.getByText('What stays is the money')).toBeVisible();
});
