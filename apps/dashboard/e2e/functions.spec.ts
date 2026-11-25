import { expect, proveFamilyNumber, STOREFRONT, test, type Page } from './support';

/**
 * K1.1 (doc 24, decision 1107): a family with no booking anywhere proves its mobile on the
 * storefront and starts a function, in Nepali on a phone and in English on a desktop, then plans
 * its ceremonies. Screenshots of each new screen for the owner.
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

test('a family starts a home bratabandha in Nepali and adds its own ceremony', async ({
  browser,
}) => {
  test.setTimeout(240_000);

  const page = await (await browser.newContext({ viewport: PHONE })).newPage();

  await page.goto(`${STOREFRONT}/ne/functions`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('आफ्नो कार्यक्रमको योजना');
  await page.screenshot({ path: `${SHOTS}/k1-functions-gate-ne-phone.png` });
  await proveFamilyNumber(page, newMobile(0));
  await expect(page.getByText('अझै कुनै कार्यक्रम छैन')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/k1-functions-empty-ne-phone.png` });

  await page.getByRole('link', { name: 'नयाँ कार्यक्रम' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('नयाँ कार्यक्रम');

  // Only the kind is asked; a home asks its municipality, searched by name.
  await page.getByRole('button', { name: 'योजना सुरु गर्नुहोस्' }).click();
  await choose(page, /कस्तो कार्यक्रम/, 'व्रतबन्ध');
  await page.getByLabel('नाम', { exact: true }).fill('आरवको व्रतबन्ध');
  await choose(page, /कहाँ$/, 'घरमै');
  await page.locator('[data-slot="autocomplete-trigger"]').click();
  await page.getByRole('searchbox').fill('बुढानिलकण्ठ');
  await page
    .getByRole('option', { name: /बुढानिलकण्ठ/ })
    .first()
    .click();
  await choose(page, /वडा$/, '४');
  await page.getByLabel('पाहुना, अनुमानित').fill('250');
  await page.getByLabel('बजेट, लाखमा').fill('8');
  await page.screenshot({ fullPage: true, path: `${SHOTS}/k1-function-start-ne-phone.png` });
  await page.getByRole('button', { name: 'योजना सुरु गर्नुहोस्' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('आरवको व्रतबन्ध');
  await expect(page.getByText('वडा ४, बुढानिलकण्ठ, काठमाडौँ')).toBeVisible();
  await expect(page.getByText('२५० पाहुना · बजेट रु ८ लाख')).toBeVisible();

  // The bratabandha's checklist, timed from a day not fixed yet; tick off the first.
  const plan = page.getByRole('region', { name: 'योजना' });

  await expect(plan.getByText('पण्डितसँग साइत तय गर्ने')).toBeVisible();
  await expect(plan.getByText('कार्यक्रमभन्दा ४ महिना अगाडि')).toBeVisible();
  await plan
    .getByRole('button', { name: 'पण्डितसँग साइत तय गर्ने भयो भनी चिनो लगाउनुहोस्' })
    .click();
  await expect(plan.getByText('९ मध्ये १ भयो')).toBeVisible();

  const ceremonies = page.getByRole('region', { name: 'विधिहरू' });

  await expect(ceremonies.getByRole('listitem')).toHaveText([/^व्रतबन्ध/, /^भोज/]);
  await page.screenshot({ fullPage: true, path: `${SHOTS}/k1-function-page-ne-phone.png` });

  // The family's own ceremony, with a time and a place.
  await page.getByRole('button', { name: 'विधि थप्नुहोस्' }).click();
  await page.getByLabel('नाम', { exact: true }).fill('मामाघरको भोज');
  await page.getByLabel('ठाउँ').fill('वडा ४ को सामुदायिक भवन');
  await page.screenshot({ path: `${SHOTS}/k1-ceremony-add-ne-phone.png` });
  await page.getByRole('button', { name: 'सुरक्षित गर्नुहोस्' }).click();
  await expect(ceremonies.getByRole('listitem')).toHaveText([/^व्रतबन्ध/, /^भोज/, /^मामाघरको भोज/]);
  await expect(ceremonies.getByText('वडा ४ को सामुदायिक भवन')).toBeVisible();

  // A vendor added by hand, what was agreed, and a payment recorded against it.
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
  await page.screenshot({ path: `${SHOTS}/k1-vendor-sheet-ne-phone.png` });
  await page.keyboard.press('Escape');
  await expect(money.getByText('रु २५,००० मिलेको · रु १०,००० तिरेको')).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/k1-function-money-ne-phone.png` });

  // The list has it, with its place.
  await page.getByRole('link', { name: 'तपाईंका कार्यक्रम' }).click();
  await expect(page.getByRole('link', { name: /आरवको व्रतबन्ध/ })).toBeVisible();
  await page.screenshot({ fullPage: true, path: `${SHOTS}/k1-functions-list-ne-phone.png` });
});

test('a family picks its wedding day from the saait list, and its ceremonies follow it', async ({
  browser,
}) => {
  test.setTimeout(240_000);

  const page = await (await browser.newContext({ viewport: DESKTOP })).newPage();

  // The number is proved once for the browser, in either language; the shared step types Nepali.
  await page.goto(`${STOREFRONT}/ne/functions`);
  await proveFamilyNumber(page, newMobile(1));
  await page.goto(`${STOREFRONT}/functions/new`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Start a function');

  await choose(page, /What are you planning/, 'Wedding');
  await page.getByRole('button', { name: /Day$/ }).click();
  await expect(page.getByRole('option').nth(1)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/k1-function-saait-en-desktop.png` });
  // The first saait day still to come: the list after "Not fixed yet".
  const saait = page.getByRole('option').nth(1);
  const picked = (await saait.locator('[data-slot="label"]').textContent()) ?? '';

  await saait.click();
  await choose(page, /Where$/, 'At a venue');
  await page.getByLabel('Budget, in lakh').fill('35');
  await page.getByRole('button', { name: 'Start planning' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wedding');
  await expect(page.getByText(picked).first()).toBeVisible();
  await expect(page.getByText('Budget Rs 35 lakh')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Ceremonies' }).getByRole('listitem')).toHaveText([
    /^Tilak/,
    /^Mehendi/,
    /^Janti/,
    /^Wedding/,
    /^Reception/,
  ]);
  await page.screenshot({ fullPage: true, path: `${SHOTS}/k1-function-page-en-desktop.png` });

  await page.getByRole('button', { name: 'Edit details' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/k1-function-edit-en-desktop.png` });
});

test('a host adds a co-host who sees the function and only what the host gave', async ({
  browser,
}) => {
  test.setTimeout(300_000);

  const host = await (await browser.newContext({ viewport: PHONE })).newPage();
  const cohostMobile = newMobile(2);

  await host.goto(`${STOREFRONT}/ne/functions/new`);
  await proveFamilyNumber(host, newMobile(3));
  await choose(host, /कस्तो कार्यक्रम/, 'पास्नी');
  await host.getByRole('button', { name: 'योजना सुरु गर्नुहोस्' }).click();
  await expect(host.getByRole('heading', { level: 1 })).toHaveText('पास्नी');

  const people = host.getByRole('region', { name: 'मानिसहरू' });

  await people.getByRole('button', { name: 'सह-आयोजक थप्नुहोस्' }).click();
  await host.getByLabel('उहाँको नाम').fill('राम मामा');
  await host.getByLabel('मोबाइल नम्बर').fill(cohostMobile);
  await choose(host, /के गर्न पाउने/, 'गेटमा आगमन गन्ने');
  await host.keyboard.press('Escape');
  await host.screenshot({ path: `${SHOTS}/k1-cohost-add-ne-phone.png` });
  await host.getByRole('dialog').getByRole('button', { name: 'सह-आयोजक थप्नुहोस्' }).click();
  await expect(people.getByRole('heading', { level: 3 })).toHaveText(['तपाईं', 'राम मामा']);
  await expect(people.getByText('गेटमा आगमन गन्ने')).toBeVisible();
  await expect(people.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
  await host.screenshot({ fullPage: true, path: `${SHOTS}/k1-people-ne-phone.png` });

  // The co-host opens the same address on their own phone and proves their own number.
  const cohost = await (await browser.newContext({ viewport: PHONE })).newPage();

  await cohost.goto(host.url());
  await proveFamilyNumber(cohost, cohostMobile);
  await expect(cohost.getByRole('heading', { level: 1 })).toHaveText('पास्नी');
  await expect(
    cohost.getByText('तपाईं राम मामा भएर यहाँ हुनुहुन्छ, आयोजकले थप्नुभएको।'),
  ).toBeVisible();
  await expect(cohost.getByRole('button', { name: 'विवरण सच्याउनुहोस्' })).toHaveCount(0);
  await expect(cohost.getByRole('region', { name: 'मानिसहरू' })).toHaveCount(0);
  await cohost.screenshot({ fullPage: true, path: `${SHOTS}/k1-cohost-view-ne-phone.png` });
});
