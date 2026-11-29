import { openFunctionTab, signInToMe, storefrontUrl } from './me-support';
import { expect, test, type Page } from './support';

/**
 * An account's contacts in the storefront's `/me` (ADR 0015; decision 1126): a family keeps its relatives once,
 * with its own tags, and invites them to a function by picking them, in Nepali on a phone; and on
 * a laptop keeps a function's guests as contacts for the next one. Each contact's page shows what
 * it was invited to. Screenshots of each new screen for the owner.
 */
const SHOTS = 'test-results/screenshots';
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1440, height: 900 };

/** A Nepal Telecom mobile no other spec uses: 986 and seven digits from the clock. */
const newMobile = (offset: number) => `986${String(Date.now() + offset).slice(-7)}`;

test.use({ storageState: { cookies: [], origins: [] } });

type ContactWords = { add: string; name: string; invited: string; tags: string; save: string };

type NewContactArgs = { name: string; invited: string; tags: string };

/** Adds a contact in the sheet, as its form asks for it. */
async function addContact(page: Page, words: ContactWords, contact: NewContactArgs) {
  await page.getByRole('button', { name: words.add }).first().click();

  const sheet = page.getByRole('dialog');

  await sheet.getByLabel(words.name, { exact: true }).fill(contact.name);
  await sheet.getByLabel(words.invited).fill(contact.invited);
  await sheet.getByLabel(words.tags).fill(contact.tags);
  await sheet.getByRole('button', { name: words.save }).click();
  await expect(sheet).toBeHidden();
}

/** Starts a puja, which opens its console. */
async function startPuja(
  page: Page,
  language: 'en' | 'ne',
  kind: RegExp,
  puja: string,
  submit: string,
) {
  await page.goto(storefrontUrl('/me/functions/new', language));
  await page.getByRole('button', { name: kind }).click();
  await page.getByRole('option', { name: puja }).first().click();
  await page.getByRole('button', { name: submit }).click();
  await page.waitForURL(/\/me\/functions\/[\w-]+$/);
}

const NEPALI = {
  add: 'सम्पर्क थप्नुहोस्',
  name: 'घरपरिवार',
  invited: 'प्रायः कति जना',
  tags: 'ट्याग',
  save: 'सुरक्षित गर्नुहोस्',
};

test('a family keeps its relatives as contacts and invites them by picking them, in Nepali', async ({
  browser,
}) => {
  test.setTimeout(300_000);

  const page = await (await browser.newContext({ viewport: PHONE })).newPage();

  await signInToMe(page, { mobile: newMobile(0) }, { next: '/me/contacts', language: 'ne' });
  await page.waitForURL(storefrontUrl('/me/contacts', 'ne'));
  await expect(page.getByText('अझै कुनै सम्पर्क छैन')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a4-contacts-empty-ne-phone.png` });

  await addContact(page, NEPALI, {
    name: 'थापा परिवार, बानेश्वर',
    invited: '4',
    tags: 'मामाघर, अफिस',
  });
  await page.screenshot({ fullPage: true, path: `${SHOTS}/a4-contacts-list-one-ne-phone.png` });
  await addContact(page, NEPALI, { name: 'राई परिवार', invited: '2', tags: 'अफिस' });
  await expect(page.getByRole('link', { name: 'थापा परिवार, बानेश्वर' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'राई परिवार' })).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/a4-contacts-list-ne-phone.png` });

  // A puja, and its guests from the contacts: both picked at once.
  await startPuja(page, 'ne', /कस्तो कार्यक्रम/, 'पूजा', 'योजना सुरु गर्नुहोस्');
  await openFunctionTab(page, 'पाहुना');
  await page.getByRole('button', { name: 'सम्पर्कबाट निम्तो' }).click();

  const picker = page.getByRole('dialog');

  await picker.getByRole('button', { name: 'देखिएका सबै छान्नुहोस्' }).click();
  await page.screenshot({ path: `${SHOTS}/a4-contact-picker-ne-phone.png` });
  await picker.getByRole('button', { name: '२ घरलाई निम्तो दिनुहोस्' }).click();
  await expect(page.getByText('२ घरलाई निम्तो गरियो').first()).toBeVisible();

  const guests = page.getByRole('main');

  await expect(guests.getByText('थापा परिवार, बानेश्वर', { exact: true })).toBeVisible();
  await expect(guests.getByText('राई परिवार', { exact: true })).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/a4-guests-from-contacts-ne-phone.png` });

  // Both are shown as invited when the picker opens again.
  await page.getByRole('button', { name: 'सम्पर्कबाट निम्तो' }).click();
  await expect(picker.getByText('निम्तो गरिएको')).toHaveCount(2);
  await page.keyboard.press('Escape');

  // The contact's own page has the puja it was invited to.
  await page.goto(storefrontUrl('/me/contacts', 'ne'));
  await page.getByRole('link', { name: 'थापा परिवार, बानेश्वर' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('थापा परिवार, बानेश्वर');
  await expect(page.getByRole('link', { name: 'पूजा' })).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/a4-contact-page-ne-phone.png` });
});

test('a family keeps a function’s guests as contacts for the next one, on a laptop', async ({
  browser,
}) => {
  test.setTimeout(240_000);

  const page = await (await browser.newContext({ viewport: DESKTOP })).newPage();

  await signInToMe(page, { mobile: newMobile(1) }, { next: '/me/contacts', language: 'ne' });
  await page.waitForURL(storefrontUrl('/me/contacts', 'ne'));
  await startPuja(page, 'en', /What are you planning/, 'Puja', 'Start planning');
  await openFunctionTab(page, 'Guests');

  const guests = page.getByRole('main');

  await guests.getByRole('button', { name: 'Add a household' }).click();
  await guests.getByLabel('Household', { exact: true }).fill('Gurung family, Pokhara');
  await guests.getByRole('textbox', { name: 'People invited' }).fill('3');
  await guests.getByRole('button', { name: 'Invite them' }).click();
  await expect(guests.getByText('Gurung family, Pokhara', { exact: true })).toBeVisible();

  await guests.getByRole('button', { name: 'Keep as contacts' }).click();
  await expect(page.getByText('1 household kept as a contact').first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a4-keep-as-contacts-en-desktop.png` });

  await page.goto(storefrontUrl('/me/contacts'));
  await expect(page.getByRole('link', { name: 'Gurung family, Pokhara' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a4-contacts-list-en-desktop.png` });
  await page.getByRole('link', { name: 'Gurung family, Pokhara' }).click();
  await expect(page.getByRole('heading', { name: 'Invited to' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a4-contact-page-en-desktop.png` });
});
