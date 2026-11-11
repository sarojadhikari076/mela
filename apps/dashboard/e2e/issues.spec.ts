import type { Locator } from '@playwright/test';

import {
  expect,
  FINANCE,
  MAILPIT_API,
  openEvent,
  signIn,
  STORAGE_STATE,
  STOREFRONT,
  test,
  type Page,
} from './support';

type Mail = { ID: string; Subject: string };

async function mailTo(page: Page, email: string): Promise<Mail[]> {
  const response = await page.request.get(
    `${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${email}"`)}`,
  );

  return ((await response.json()) as { messages: Mail[] }).messages;
}

/** The private link from the newest email whose subject contains this. */
async function linkFrom(page: Page, email: string, subject: string): Promise<string> {
  let link = '';

  await expect(async () => {
    const mail = (await mailTo(page, email)).find(({ Subject }) => Subject.includes(subject));

    expect(mail).toBeDefined();

    const message = await page.request.get(`${MAILPIT_API}/message/${mail?.ID ?? ''}`);
    const { HTML } = (await message.json()) as { HTML: string };

    link = /href="([^"]+\/issues\/IR-[^"]+)"/.exec(HTML)?.[1] ?? '';
    expect(link).not.toBe('');
  }).toPass({ timeout: 20_000 });

  return link;
}

/**
 * Presses a control in a drawer, at the first attempt.
 *
 * **A drawer is dismissed by a retried click, not by a save.** It is React Aria's scroll-snap
 * sheet, and when a click has to wait — for a save still in flight to enable the control, for a
 * toast to move off it, for the sheet to finish sliding in — Playwright retries, and each retry
 * scrolls the control into view with a forced alignment: `end`, then `center`, then `start`, on
 * both axes. The inline half scrolls the sheet's own container toward its closed snap point,
 * which is exactly what a swipe away does: the sheet closes itself, the address loses `?issue=`,
 * and the control is "outside of the viewport" and then detached. Measured, with every save's
 * `router.refresh()` leaving the drawer's own elements in place (doc 20).
 *
 * So the drawer is at rest, all of it on screen, and the control is enabled before the press, and
 * the control is brought to the middle of the drawer along the drawer's own axis only, clear of
 * the toasts along the bottom edge. The door's `pressInSheet` is the same idea.
 */
async function pressInDrawer(drawer: Locator, control: Locator): Promise<void> {
  await expect(drawer).toBeInViewport({ ratio: 1 });
  await expect(control).toBeEnabled();
  await control.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'nearest' });
  });
  await control.click();
}

type ReportArgs = { summary: string; email: string };

/** From the event page, as an attendee would. Returns the reference shown. */
async function report(page: Page, { summary, email }: ReportArgs) {
  await page.goto(`${STOREFRONT}/e/riverside-festival-2027`);
  await page.getByRole('link', { name: 'Report a problem' }).click();
  await expect(page.getByRole('heading', { name: 'Report a problem' })).toBeVisible();

  // Nothing chosen, nothing typed: each field says what to fix.
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('Choose what this is about')).toBeVisible();
  await expect(page.getByText('Say in a few words what happened')).toBeVisible();

  await page.getByRole('button', { name: /What’s it about/ }).click();
  await page.getByRole('option', { name: /^Lost something/ }).click();
  await page.getByLabel('What happened?').fill(summary);
  await page.getByLabel('What did you lose?').fill('Green metal water bottle');
  await page.getByLabel('Where?').fill('By the main stage bar');
  await page.getByLabel('Your name').fill('Ada Byron');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send report' }).click();

  await expect(page.getByRole('heading', { name: 'Report sent' })).toBeFocused();

  return (await page.getByText(/^IR-[A-Z2-9]{6}$/).textContent()) ?? '';
}

test.describe('attendee reports', () => {
  test.use({ storageState: STORAGE_STATE });

  test('an attendee reports, the team replies and resolves, and the attendee answers', async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);

    const email = `e2e-issue-${String(Date.now())}@example.com`;
    const summary = `E2E lost bottle ${String(Date.now())}`;
    const attendee = await browser.newContext();
    const attendeePage = await attendee.newPage();
    const reference = await report(attendeePage, { summary, email });
    const followLink = await linkFrom(attendeePage, email, 'passed your report');

    // The team sees it at the top of the inbox, waiting for a reply.
    await page.goto('/issues');
    await page.getByRole('searchbox', { name: 'Search reports' }).fill(reference);
    // The search goes into the address, and the list reads again before a click can land.
    await expect(page).toHaveURL(new RegExp(`q=${reference}`));

    const row = page.getByRole('row', { name: new RegExp(summary) });

    await expect(row).toContainText('Waiting for a reply');
    await row.click();

    const drawer = page.getByRole('dialog', { name: `Report ${reference}` });

    await expect(drawer).toContainText(email);
    await expect(drawer).toContainText('Green metal water bottle');

    const whoSeesIt = drawer.getByRole('radiogroup', { name: 'Who sees it' });
    const note = drawer.getByRole('textbox', { name: 'Note' });

    await pressInDrawer(drawer, whoSeesIt.getByText('Note for the team'));
    await note.fill('Checking the lost property box.');
    await pressInDrawer(drawer, drawer.getByRole('button', { name: 'Add note' }));
    await expect(drawer.getByText('Checking the lost property box.')).toBeVisible();
    // The live update can show the note before its own request has answered, and until it has the
    // composer's one button is still pending. The box empties when it answers.
    await expect(note).toHaveValue('');

    const reply = drawer.getByRole('textbox', { name: 'Reply' });

    await pressInDrawer(drawer, whoSeesIt.getByText(/^Reply to/));
    await reply.fill('We have a green bottle at the information tent.');
    await pressInDrawer(drawer, drawer.getByRole('button', { name: 'Send reply' }));
    await expect(reply).toHaveValue('');
    await expect(drawer.getByText('In progress', { exact: true })).toBeVisible();

    await pressInDrawer(drawer, drawer.getByRole('button', { name: 'Resolve' }));
    await expect(drawer.getByText('Resolved', { exact: true }).first()).toBeVisible();

    // The reply and the resolution each reach the attendee.
    await expect
      .poll(async () => (await mailTo(page, email)).map(({ Subject }) => Subject).sort(), {
        timeout: 20_000,
      })
      .toEqual(
        [
          'Riverside Events replied to your report',
          'Riverside Events resolved your report',
          'We’ve passed your report to Riverside Events',
        ].sort(),
      );

    // The attendee sees the reply and never the team's note, and writing again reopens it.
    await attendeePage.goto(followLink);
    await expect(attendeePage.getByRole('heading', { name: summary })).toBeVisible();
    await expect(
      attendeePage.getByText('We have a green bottle at the information tent.'),
    ).toBeVisible();
    await expect(attendeePage.getByText('Checking the lost property box.')).toBeHidden();
    await attendeePage.getByLabel('Add a reply').fill('Thanks, I’ll come by at 7.');
    await attendeePage.getByRole('button', { name: 'Send reply' }).click();
    await expect(attendeePage.getByText('Thanks, I’ll come by at 7.')).toBeVisible();
    await expect(attendeePage.getByText('Open', { exact: true })).toBeVisible();

    // Without the fragment, the link proves nothing.
    await attendeePage.goto(followLink.split('#')[0] ?? '');
    await expect(
      attendeePage.getByRole('heading', { name: 'We can’t open this report' }),
    ).toBeVisible();
    await attendee.close();

    await page.reload();
    await expect(drawer.getByText('Thanks, I’ll come by at 7.')).toBeVisible();
  });

  test('the team logs a found item and matches it to a lost report', async ({ page }) => {
    const summary = `E2E handed in ${String(Date.now())}`;

    // The seeded lost camera is waiting for a reply, so the bell says so and links to the inbox.
    await page.goto('/');
    await page.getByRole('button', { name: /^Notifications, \d+ need attention$/ }).click();
    await expect(
      page.getByRole('link', { name: /Attendee reports .*waiting for a reply/ }),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    await openEvent(page, 'Riverside Festival 2027');
    await page.goto(`${new URL(page.url()).pathname}/issues`);
    await expect(page.getByRole('main')).toContainText('IR-SEEDA2');

    await page.getByRole('button', { name: 'Log an item' }).click();

    const logDrawer = page.getByRole('dialog', { name: 'Log an item or problem' });

    await logDrawer.getByLabel('Summary').fill(summary);
    await logDrawer.getByLabel('Item').fill('Black camera');
    await pressInDrawer(logDrawer, logDrawer.getByRole('button', { name: 'Log it' }));

    const drawer = page.getByRole('dialog', { name: /^Report IR-/ });

    await expect(drawer).toContainText(summary);
    await expect(drawer).toContainText('Logged by the team');

    // Nobody to reply to, so only notes.
    await expect(drawer.getByRole('radiogroup', { name: 'Who sees it' })).toHaveCount(0);
    await expect(drawer.getByRole('button', { name: 'Add note' })).toBeVisible();

    const match = drawer.getByRole('button', { name: 'Matches a lost report' });

    await pressInDrawer(drawer, match);
    await page.getByRole('option', { name: /IR-SEEDA2/ }).click();
    // Matched once the report names its match. The lost report's summary is in the drawer from the
    // start, as an option of the select's hidden native twin, so finding that text proves nothing.
    await expect(
      drawer.getByRole('button', { name: 'IR-SEEDA2: Lost a black Canon camera' }),
    ).toBeVisible();

    // Undo, so the seeded camera stays unmatched for the owner's own test.
    await pressInDrawer(drawer, match);
    await page.getByRole('option', { name: 'Not matched' }).click();
    await expect(drawer).not.toContainText('Matched with');
  });
});

test('finance has no Issues', async ({ page }) => {
  await signIn(page, FINANCE);
  await page.goto('/issues');
  await expect(page.getByText("Your role can't see reports")).toBeVisible();
});
