import { readFile } from 'node:fs/promises';

import { clearTexts, expect, followLink, readText, STOREFRONT, test, type Page } from './support';

/**
 * The sagun ledger (doc 22, P2d; decisions 950 to 957), as a family keeps it on the night: the
 * hired writer at the gift table writes envelopes on their own phone, keeps writing with no signal
 * and sends when it returns; the host reads the totals at midnight, with what each household gave
 * the family before and what the family gave them, and downloads the book. The writer never sees
 * the ledger. The seeded Shresthas' wedding at Utsav (`seed/palace-gifts.ts`); screenshots of each
 * new screen at 375 and 1440 pixels for the owner.
 */
const SHOTS = 'test-results/screenshots';
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1440, height: 900 };
/** The Shresthas' number, and the gift writer they trust, as `palace-gifts.ts` seeds them. */
const HOST = '9841000001';
const WRITER = '9851000014';
const ALL_SENT = 'यहाँ लेखिएका सबै सगुन Mela मा पुगे।';

test.use({ storageState: { cookies: [], origins: [] } });

const inbox = (mobile: string) => `977${mobile}@sms.localhost`;

/**
 * Proves `mobile` with the code texted to it. A number gets one code a minute, and the family
 * page's spec may have asked for the host's moments ago, so a code that doesn't come is asked for
 * again once the minute is up.
 */
async function prove(page: Page, mobile: string) {
  await expect(async () => {
    if (await page.getByLabel('SMS को कोड').isVisible()) {
      await page.getByRole('button', { name: 'अर्को नम्बर प्रयोग गर्नुहोस्' }).click();
    }

    await clearTexts(page, inbox(mobile));
    await page.getByLabel('मोबाइल नम्बर').fill(mobile);
    await page.getByRole('button', { name: 'मलाई कोड SMS गर्नुहोस्' }).click();
    await expect(page.getByLabel('SMS को कोड')).toBeVisible();
    await page.getByLabel('SMS को कोड').fill(await readText(page, inbox(mobile), /^(\d{6}) /));
  }).toPass({ intervals: [65_000], timeout: 150_000 });
}

async function writeGift(page: Page, giver: string, rupees: string) {
  await page.getByLabel('कसले दिनुभयो').fill(giver);
  await page.getByLabel('रकम (रु)').fill(rupees);
  await page.getByRole('button', { name: 'सगुन राख्नुहोस्' }).click();
  await expect(page.getByText(`${giver} को सगुन राखियो।`)).toBeVisible();
}

test('a family keeps its sagun at the table, with no signal too, and reads the ledger', async ({
  browser,
}) => {
  test.setTimeout(420_000);

  // The host, on their phone: their wedding, and the way to its sagun.
  const hostPhone = await browser.newContext({ viewport: PHONE });
  const host = await hostPhone.newPage();

  await host.goto(`${STOREFRONT}/ne/f`);
  await prove(host, HOST);
  await followLink(host, host.getByRole('link', { name: /Shrestha family/ }).first());
  await expect(host.getByRole('heading', { level: 2, name: 'सगुन' })).toBeVisible();
  await host.getByRole('heading', { level: 2, name: 'सगुन' }).scrollIntoViewIfNeeded();
  await host.screenshot({ path: `${SHOTS}/p2d-family-sagun-card-phone.png` });

  // The ledger at midnight: the total, cash and QR side by side, and what came before.
  await followLink(host, host.getByRole('link', { name: 'सगुनको हिसाब' }));
  await expect(
    host.getByRole('heading', { level: 1, name: 'Shrestha family को सगुन' }),
  ).toBeVisible();
  await expect(host.getByText('जम्मा प्राप्त')).toBeVisible();
  await expect(host.getByText(/तपाईंले .+ दिनुभयो/).first()).toBeVisible();
  await expect(host.getByText('काटियो').first()).toBeVisible();
  await host.screenshot({ fullPage: true, path: `${SHOTS}/p2d-ledger-phone.png` });
  await host.setViewportSize(DESKTOP);
  await host.screenshot({ fullPage: true, path: `${SHOTS}/p2d-ledger-desktop.png` });
  await host.setViewportSize(PHONE);

  // The family's own copy, in Nepali, from the page itself.
  const [download] = await Promise.all([
    host.waitForEvent('download'),
    host.getByRole('button', { name: 'डाउनलोड (CSV)' }).first().click(),
  ]);

  expect(download.suggestedFilename()).toMatch(/^sagun-[\d-]+\.csv$/);
  expect(await readFile(await download.path(), 'utf8')).toContain('राम बहादुर कार्की, बानेश्वर');

  const ledgerUrl = host.url();
  const tableUrl = ledgerUrl.replace(/\/gifts$/, '/table');

  // The writer, at the table on their own phone, with their own code.
  const writerPhone = await browser.newContext({ viewport: PHONE });
  const writer = await writerPhone.newPage();

  await writer.goto(tableUrl);
  await expect(writer.getByRole('heading', { level: 1, name: 'सगुन टेबल' })).toBeVisible();
  await writer.screenshot({ fullPage: true, path: `${SHOTS}/p2d-gift-table-gate-phone.png` });
  await prove(writer, WRITER);
  await expect(
    writer.getByRole('heading', { level: 1, name: 'Shrestha family को सगुन टेबल' }),
  ).toBeVisible();
  await writeGift(writer, 'Kafle family, Kirtipur', '5001');
  await expect(writer.getByText(ALL_SENT)).toBeVisible();
  await writer.screenshot({ fullPage: true, path: `${SHOTS}/p2d-gift-table-phone.png` });
  await writer.setViewportSize(DESKTOP);
  await writer.screenshot({ fullPage: true, path: `${SHOTS}/p2d-gift-table-desktop.png` });
  await writer.setViewportSize(PHONE);

  // The signal goes: the next envelope is kept on the phone, and the table still opens.
  await writer.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await writerPhone.setOffline(true);
  await writeGift(writer, 'Basnet family', '2001');
  await expect(writer.getByText(/नेटवर्क छैन।/)).toBeVisible();
  await expect(writer.getByText('पठाउन बाँकी')).toBeVisible();
  await writer.screenshot({ fullPage: true, path: `${SHOTS}/p2d-gift-table-offline-phone.png` });
  await writer.reload();
  await expect(writer.getByText('Basnet family')).toBeVisible();

  // The signal comes back, and the table sends what it kept.
  await writerPhone.setOffline(false);
  await expect(writer.getByText(ALL_SENT)).toBeVisible({ timeout: 30_000 });

  // The writer writes; the ledger is the family's.
  await writer.goto(ledgerUrl);
  await expect(writer.getByText('मुख्य व्यक्तिले हिसाब तपाईंसँग बाँडेका छैनन्')).toBeVisible();

  // The host sees both, and corrects one: the old entry is struck out and the new one written.
  await host.reload();
  await expect(host.getByText('Kafle family, Kirtipur')).toBeVisible();
  await expect(host.getByText('Basnet family')).toBeVisible();
  await host
    .getByRole('button', { name: 'Basnet family को सगुन सच्याउनुहोस् वा काट्नुहोस्' })
    .click();
  await host.getByRole('menuitem', { name: 'सच्याउनुहोस्' }).click();
  await host.getByLabel('रकम (रु)').fill('2100');
  await host.getByRole('button', { name: 'सच्याएको राख्नुहोस्' }).click();
  await expect(host.getByText('Basnet family')).toHaveCount(2);
  await expect(
    host.getByRole('listitem').filter({ hasText: 'Basnet family' }).filter({ hasText: 'Rs 2,100' }),
  ).toHaveCount(1);

  // Signing out of the table leaves nothing of it on the writer's phone.
  await writer.goto(tableUrl);
  await writer.getByRole('button', { name: 'यो फोनबाट बाहिर निस्कनुहोस्' }).click();
  await expect(writer.getByLabel('मोबाइल नम्बर')).toBeVisible();
  expect(
    await writer.evaluate(async () =>
      (await indexedDB.databases()).some(({ name }) => name === 'mela-gifts'),
    ),
  ).toBe(false);
});
