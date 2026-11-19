import { randomUUID } from 'node:crypto';

import type { Browser, Page } from '@playwright/test';

import { emailedCode } from './sign-up';
import { chooseFromMenu, expect, MAILPIT_API, STORAGE_STATE, test } from './support';

test.use({ storageState: STORAGE_STATE });

const PASSWORD = 'e2e-only-test-password';

const emailAddress = () => `invited-${randomUUID()}@example.com`;

/** Reads the real email, which also proves the outbox, the worker and delivery all ran. */
async function invitationLink(page: Page, to: string): Promise<string> {
  let link = '';

  await expect(async () => {
    const search = await page.request.get(
      `${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${to}"`)}`,
    );
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    const [newest] = messages;

    if (!newest) {
      throw new Error('No email yet');
    }

    const message = await page.request.get(`${MAILPIT_API}/message/${newest.ID}`);
    const { HTML } = (await message.json()) as { HTML: string };

    link = /href="([^"]+\/invite#[^"]+)"/.exec(HTML)?.[1] ?? '';
    expect(link).not.toBe('');
  }).toPass({ timeout: 20_000 });

  return link;
}

async function inviteFromTeamPage(page: Page, to: string, role: RegExp) {
  await page.goto('/team');
  await page.getByRole('button', { name: 'Invite someone' }).click();

  const dialog = page.getByRole('dialog', { name: 'Invite someone' });

  await dialog.getByLabel('Email', { exact: true }).fill(to);
  await dialog.getByRole('button', { name: /Role/ }).click();
  await page.getByRole('option', { name: role }).click();
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.getByRole('region', { name: 'Invitations' })).toContainText(to);
}

async function freshPage(browser: Browser) {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });

  return context.newPage();
}

test('a new person joins from the email, and the owner can manage them', async ({
  page,
  browser,
}) => {
  const to = emailAddress();
  const name = `Invited ${to.slice(8, 16)}`;

  await inviteFromTeamPage(page, to, /^Finance/);

  const link = await invitationLink(page, to);
  const guest = await freshPage(browser);

  await guest.goto(link);
  await expect(guest.getByRole('heading', { name: 'Join Riverside Events' })).toBeVisible();
  await expect(guest).toHaveURL(/\/invite$/);

  await guest.getByRole('link', { name: 'Create an account' }).click();
  await guest.getByLabel('Your name').fill(name);
  await guest.getByLabel('Email', { exact: true }).fill(to);
  await guest.getByLabel('Password').fill(PASSWORD);
  await guest.getByRole('button', { name: 'Create account' }).click();
  // The address is confirmed by its emailed code first (decision 761), which leads back here.
  await expect(guest.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await guest
    .getByRole('textbox')
    .first()
    .fill(await emailedCode(guest, to));

  await guest.getByRole('button', { name: 'Join Riverside Events' }).click();
  await expect(guest).toHaveURL('/');
  await guest.goto('/events');
  await expect(
    guest.getByRole('link', { name: 'Riverside Festival 2027', exact: true }),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByRole('row', { name: new RegExp(name) })).toContainText('Finance');
  await expect(page.getByRole('region', { name: 'Invitations' }).getByText(to)).toHaveCount(0);

  await chooseFromMenu(page, `Actions for ${name}`, 'Change role');

  const dialog = page.getByRole('dialog', { name: `Change ${name}'s role` });

  await dialog.getByRole('button', { name: /Role/ }).click();
  await page.getByRole('option', { name: /^Door staff/ }).click();
  await dialog.getByRole('button', { name: 'Save role' }).click();
  await expect(page.getByRole('row', { name: new RegExp(name) })).toContainText('Door staff');

  await page.getByRole('button', { name: `Actions for ${name}` }).click();
  await page.getByRole('menuitem', { name: 'Remove from team' }).click();
  await page.getByRole('button', { name: 'Remove from team' }).click();
  await expect(page.getByRole('row', { name: new RegExp(name) })).toBeHidden();

  await guest.reload();
  await expect(
    guest.getByRole('button', { name: 'Riverside Festival 2027', exact: true }),
  ).toBeHidden();
});

test('a withdrawn link says so, and resending replaces the old link', async ({ page, browser }) => {
  const to = emailAddress();

  await inviteFromTeamPage(page, to, /^Door staff/);

  const first = await invitationLink(page, to);
  const row = page.getByRole('listitem', { name: to });

  await row.getByRole('button', { name: `Actions for ${to}` }).click();
  await page.getByRole('menuitem', { name: 'Resend' }).click();
  await expect(page.getByText(`Sent a new invitation to ${to}`)).toBeVisible();

  let second = first;

  await expect(async () => {
    second = await invitationLink(page, to);
    expect(second).not.toBe(first);
  }).toPass({ timeout: 20_000 });

  const guest = await freshPage(browser);

  await guest.goto(first);
  await expect(guest.getByRole('heading', { name: "We can't find that invitation" })).toBeVisible();

  await row.getByRole('button', { name: `Actions for ${to}` }).click();
  await page.getByRole('menuitem', { name: 'Withdraw' }).click();
  await page.getByRole('button', { name: 'Withdraw invitation' }).click();
  await expect(row).toBeHidden();

  const another = await freshPage(browser);

  await another.goto(second);
  await expect(another.getByRole('heading', { name: 'This invitation has closed' })).toBeVisible();
});

test('the wrong account is told what to do', async ({ page }) => {
  const to = emailAddress();

  await inviteFromTeamPage(page, to, /^Finance/);
  await page.goto(await invitationLink(page, to));

  await expect(
    page.getByText('You’re signed in as').or(page.getByText("You're signed in as")),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Join Riverside Events' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();

  // Nobody accepts this one, so withdraw it or it stays on the shared Team page.
  await page.goto('/team');
  await page
    .getByRole('listitem', { name: to })
    .getByRole('button', { name: `Actions for ${to}` })
    .click();
  await page.getByRole('menuitem', { name: 'Withdraw' }).click();
  await page.getByRole('button', { name: 'Withdraw invitation' }).click();
  await expect(page.getByRole('listitem', { name: to })).toBeHidden();
});

test('owners can’t be managed, and nobody can manage themselves', async ({ page }) => {
  await page.goto('/team');

  await expect(page.getByRole('button', { name: 'Actions for Finn Finance' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Actions for Admin/ })).toBeHidden();
});
