import { nextOf, openFunctionTab, signInToMe, storefrontUrl } from './me-support';
import { clearTexts, expect, readText, test, type Page } from './support';

/**
 * A family's functions in the storefront's `/me` (ADR 0015; decisions 1107 and 1125): a family
 * signs in by its mobile, starts a function, and plans it from its console's tabs, in Nepali on a
 * phone and in English on a desktop; a co-host the host adds signs in by their own number and
 * sees only what the host gave; an account with only an address adds its mobile first.
 * Screenshots of each new screen for the owner.
 */
const SHOTS = 'test-results/screenshots';
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1440, height: 900 };

/** A Nepal Telecom mobile no other spec uses: 986 and seven digits from the clock. */
const newMobile = (offset: number) => `986${String(Date.now() + offset).slice(-7)}`;

test.use({ storageState: { cookies: [], origins: [] } });

async function choose(page: Page, field: RegExp, option: string | RegExp) {
  await page.getByRole('button', { name: field }).click();
  await page.getByRole('option', { name: option }).first().click();
}

test('a family starts a home bratabandha in /me, in Nepali on a phone, and plans it', async ({
  browser,
}) => {
  test.setTimeout(300_000);

  const page = await (await browser.newContext({ viewport: PHONE })).newPage();

  // Its functions, signed in on the way by the family's mobile, in Nepali.
  await signInToMe(page, { mobile: newMobile(0) }, { next: '/me/functions', language: 'ne' });
  await page.waitForURL(storefrontUrl('/me/functions', 'ne'));
  await expect(page.getByText('अझै कुनै कार्यक्रम छैन')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a3-functions-empty-ne-phone.png` });

  await page.getByRole('link', { name: 'नयाँ कार्यक्रम' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('नयाँ कार्यक्रम');

  // Only the kind is asked; a home asks its municipality, searched by name.
  await page.getByRole('button', { name: 'योजना सुरु गर्नुहोस्' }).click();
  await choose(page, /कस्तो कार्यक्रम/, 'व्रतबन्ध');
  await page.getByLabel('नाम', { exact: true }).fill('आरवको व्रतबन्ध');
  await choose(page, /कहाँ$/, 'घरमै');
  // The page's own picker: the workspace switcher is one too.
  await page.getByRole('main').locator('[data-slot="autocomplete-trigger"]').click();
  await page.getByRole('searchbox').fill('बुढानिलकण्ठ');
  await page
    .getByRole('option', { name: /बुढानिलकण्ठ/ })
    .first()
    .click();
  await choose(page, /वडा$/, '४');
  await page.getByLabel('पाहुना, अनुमानित').fill('250');
  await page.getByLabel('बजेट, लाखमा').fill('8');
  await page.screenshot({ fullPage: true, path: `${SHOTS}/a3-function-start-ne-phone.png` });
  await page.getByRole('button', { name: 'योजना सुरु गर्नुहोस्' }).click();

  // Its console: the header, and the overview's ceremonies.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('आरवको व्रतबन्ध');
  await expect(
    page.getByText(/वडा ४, बुढानिलकण्ठ, काठमाडौँ · २५० पाहुना · बजेट रु ८ लाख/),
  ).toBeVisible();

  const ceremonies = page.getByRole('region', { name: 'विधिहरू' });

  await expect(ceremonies.getByRole('listitem')).toHaveText([/^व्रतबन्ध/, /^भोज/]);
  await page.screenshot({ fullPage: true, path: `${SHOTS}/a3-function-overview-ne-phone.png` });

  // The family's own ceremony, with a time and a place.
  await page.getByRole('button', { name: 'विधि थप्नुहोस्' }).click();
  await page.getByLabel('नाम', { exact: true }).fill('मामाघरको भोज');
  await page.getByLabel('ठाउँ').fill('वडा ४ को सामुदायिक भवन');
  await page.getByRole('button', { name: 'सुरक्षित गर्नुहोस्' }).click();
  await expect(ceremonies.getByRole('listitem')).toHaveText([/^व्रतबन्ध/, /^भोज/, /^मामाघरको भोज/]);

  // The plan: the bratabandha's checklist, timed from a day not fixed yet; tick off the first.
  await openFunctionTab(page, 'योजना');

  const plan = page.getByRole('region', { name: 'योजना' });

  await expect(plan.getByText('पण्डितसँग साइत तय गर्ने')).toBeVisible();
  await plan
    .getByRole('button', { name: 'पण्डितसँग साइत तय गर्ने भयो भनी चिनो लगाउनुहोस्' })
    .click();
  await expect(plan.getByText('९ मध्ये १ भयो')).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/a3-function-plan-ne-phone.png` });

  // The money: a vendor added by hand, what was agreed, and a payment recorded against it.
  await openFunctionTab(page, 'पैसा');

  const money = page.getByRole('region', { name: 'सेवा प्रदायक र पैसा' });

  await money.getByRole('button', { name: 'सेवा प्रदायक थप्नुहोस्' }).click();
  await page.getByLabel('नाम', { exact: true }).fill('हरि प्रसाद अधिकारी');
  await page.getByLabel('मिलेको रकम, रुपैयाँमा').fill('25000');
  await page.getByRole('button', { name: 'सुरक्षित गर्नुहोस्' }).click();
  await expect(money.getByText('रु २५,००० मिलेको')).toBeVisible();
  await money.getByRole('button', { name: /हरि प्रसाद अधिकारी/ }).click();
  await page.getByRole('textbox', { name: /^रकम, रुपैयाँमा/ }).fill('10000');
  await page.getByRole('button', { name: 'भुक्तानी लेख्नुहोस्' }).click();
  await expect(page.getByRole('dialog').getByText(/रु १०,००० ·/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(money.getByText('रु २५,००० मिलेको · रु १०,००० तिरेको')).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/a3-function-money-ne-phone.png` });

  // The guests: a household invited, its link sent from the family's own phone.
  await openFunctionTab(page, 'पाहुना');
  await expect(page.getByRole('heading', { level: 2, name: 'पाहुना' })).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/a3-function-guests-ne-phone.png` });

  // The list has it, planning.
  await page.goto(storefrontUrl('/me/functions', 'ne'));
  await expect(page.getByRole('link', { name: 'आरवको व्रतबन्ध' })).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/a3-functions-list-ne-phone.png` });
});

test('a family picks its wedding day from the saait list on a desktop, in English', async ({
  browser,
}) => {
  test.setTimeout(240_000);

  const page = await (await browser.newContext({ viewport: DESKTOP })).newPage();

  await signInToMe(page, { mobile: newMobile(1) }, { next: '/me/functions/new', language: 'ne' });
  await page.waitForURL(storefrontUrl('/me/functions/new', 'ne'));
  // A mobile signs in in Nepali, where its country is Nepal; the rest of this is in English.
  await page.goto(storefrontUrl('/me/functions/new'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Start a function');
  await page.screenshot({ path: `${SHOTS}/a3-function-start-en-desktop.png` });

  await choose(page, /What are you planning/, 'Wedding');
  await page.getByRole('button', { name: /Day$/ }).click();
  await expect(page.getByRole('option').nth(1)).toBeVisible();
  // The first saait day still to come: the list after "Not fixed yet".
  const saait = page.getByRole('option').nth(1);
  const picked = (await saait.locator('[data-slot="label"]').textContent()) ?? '';

  await saait.click();
  await choose(page, /Where$/, 'At a venue');
  await page.getByLabel('Budget, in lakh').fill('35');
  await page.getByRole('button', { name: 'Start planning' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wedding');
  await expect(page.getByText(picked).first()).toBeVisible();
  await expect(page.getByText(/Budget Rs 35 lakh/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Ceremonies' }).getByRole('listitem')).toHaveText([
    /^Tilak/,
    /^Mehendi/,
    /^Janti/,
    /^Wedding/,
    /^Reception/,
  ]);
  await page.screenshot({ path: `${SHOTS}/a3-function-overview-en-desktop.png` });

  await page.getByRole('button', { name: 'Edit details' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a3-function-edit-en-desktop.png` });
  await page.keyboard.press('Escape');

  await openFunctionTab(page, 'Plan');
  await expect(page.getByRole('region', { name: 'The plan' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a3-function-plan-en-desktop.png` });

  await page.goto(storefrontUrl('/me/functions'));
  await expect(page.getByRole('link', { name: 'Wedding' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a3-functions-list-en-desktop.png` });
  await page.goto(storefrontUrl('/me'));
  await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a3-me-home-en-desktop.png` });
});

test('a host adds a co-host who signs in by their number and sees only what was given', async ({
  browser,
}) => {
  test.setTimeout(400_000);

  const host = await (await browser.newContext({ viewport: PHONE })).newPage();
  const cohostMobile = newMobile(2);

  await signInToMe(host, { mobile: newMobile(3) }, { next: '/me/functions/new', language: 'ne' });
  await host.waitForURL(storefrontUrl('/me/functions/new', 'ne'));
  await choose(host, /कस्तो कार्यक्रम/, 'पास्नी');
  await host.getByRole('button', { name: 'योजना सुरु गर्नुहोस्' }).click();
  await expect(host.getByRole('heading', { level: 1 })).toHaveText('पास्नी');

  const functionUrl = host.url();

  await openFunctionTab(host, 'मानिस');

  const people = host.getByRole('region', { name: 'मानिसहरू' });

  await people.getByRole('button', { name: 'सह-आयोजक थप्नुहोस्' }).click();
  await host.getByLabel('उहाँको नाम').fill('राम मामा');
  await host.getByLabel('मोबाइल नम्बर').fill(cohostMobile);
  await choose(host, /के गर्न पाउने/, 'गेटमा आगमन गन्ने');
  await host.keyboard.press('Escape');
  await host.getByRole('dialog').getByRole('button', { name: 'सह-आयोजक थप्नुहोस्' }).click();
  await expect(people.getByRole('heading', { level: 3 })).toHaveText(['तपाईं', 'राम मामा']);
  await expect(people.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
  await host.screenshot({ fullPage: true, path: `${SHOTS}/a3-function-people-ne-phone.png` });

  // The co-host opens the function's link on their own phone and signs in by their own number.
  const cohost = await (await browser.newContext({ viewport: PHONE })).newPage();

  await cohost.goto(functionUrl);
  await signInToMe(cohost, { mobile: cohostMobile }, { next: nextOf(functionUrl), language: 'ne' });
  await cohost.waitForURL(functionUrl);
  await expect(cohost.getByRole('heading', { level: 1 })).toHaveText('पास्नी');
  await expect(cohost.getByRole('button', { name: 'विवरण सच्याउनुहोस्' })).toHaveCount(0);
  await expect(cohost.getByRole('link', { name: 'पैसा' })).toHaveCount(0);
  await openFunctionTab(cohost, 'मानिस');
  await expect(
    cohost.getByText('तपाईं राम मामा भएर यहाँ हुनुहुन्छ, आयोजकले थप्नुभएको।'),
  ).toBeVisible();
  await cohost.screenshot({ fullPage: true, path: `${SHOTS}/a3-cohost-view-ne-phone.png` });
});

test('an account with only an address adds its mobile before it starts a function', async ({
  browser,
}) => {
  test.setTimeout(240_000);

  const page = await (await browser.newContext({ viewport: DESKTOP })).newPage();
  const mobile = newMobile(4);

  // An address, the way an organiser signs in: its code makes the account.
  await signInToMe(page, { email: `sita-${mobile}@example.com` }, { next: '/me/functions/new' });
  await page.waitForURL(storefrontUrl('/me/functions/new'));
  await expect(page.getByRole('heading', { name: 'Add your mobile first' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/a3-function-add-mobile-en-desktop.png` });

  // The code texted to it proves it, and the function's form follows.
  const inbox = `977${mobile}@sms.localhost`;

  await clearTexts(page, inbox);
  await page.getByLabel('Mobile number').fill(mobile);
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await page
    .getByRole('textbox', { name: /6-digit code/ })
    .first()
    .click();
  await page.keyboard.type(await readText(page, inbox, /^(\d{6}) /));
  await expect(page.getByRole('button', { name: 'Start planning' })).toBeVisible();
});
