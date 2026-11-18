import { expect, MAILPIT_API, type Page } from './support';

type Mailbox = { messages: { ID: string; Subject: string }[] };

/**
 * The 6-digit code in the newest email to an address, read from Mailpit, which also proves the
 * outbox, the worker and delivery all ran (decision 761).
 */
export async function emailedCode(page: Page, to: string): Promise<string> {
  let code = '';

  await expect(async () => {
    const search = await page.request.get(
      `${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${to}" subject:"Mela code"`)}`,
    );
    const { messages } = (await search.json()) as Mailbox;

    code = /\b(\d{6})\b/.exec(messages[0]?.Subject ?? '')?.[1] ?? '';
    expect(code).not.toBe('');
  }).toPass({ timeout: 20_000 });

  return code;
}

type SignUpArgs = { name: string; email: string; password: string };

/** Signs up a new person and confirms the address by the emailed code, as anyone does. */
export async function signUpAndConfirm(
  page: Page,
  { name, email, password }: SignUpArgs,
): Promise<void> {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await page
    .getByRole('textbox')
    .first()
    .fill(await emailedCode(page, email));
  await expect(page).toHaveURL('/organizations/new');
}
