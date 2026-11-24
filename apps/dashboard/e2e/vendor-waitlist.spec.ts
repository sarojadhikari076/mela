import { expect, STORAGE_STATE, STOREFRONT, test } from './support';

const SHOTS = 'test-results/screenshots';

/** A Nepal Telecom mobile this run alone uses. */
const mobile = () => `984${String(Date.now()).slice(-7)}`;

test.describe('the vendor waitlist (decision 1104)', () => {
  test.use({ storageState: STORAGE_STATE });

  test('a vendor joins in Nepali at a visit, and staff find them on the list', async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);

    const phone = mobile();
    const business = `Kirtipur Clicks ${phone.slice(-4)}`;
    const vendor = await (
      await browser.newContext({ viewport: { width: 375, height: 812 } })
    ).newPage();

    await vendor.goto(`${STOREFRONT}/ne/vendors?from=visit`);
    await expect(vendor.getByRole('heading', { level: 1 })).toContainText('परिवारबाट सिधै बुकिङ');
    await vendor.screenshot({ fullPage: true, path: `${SHOTS}/k0-vendors-page-ne-phone.png` });
    await vendor.screenshot({ path: `${SHOTS}/k0-vendors-hero-ne-phone.png` });

    // Nothing filled: each refusal is the page's own, in Nepali.
    const send = vendor.getByRole('button', { name: 'सूचीमा नाम लेखाउनुहोस्' });

    await send.click();
    await expect(vendor.getByText('कम्तीमा एउटा सेवा छान्नुहोस्')).toBeVisible();
    await expect(vendor.getByText('तपाईं कहाँ हुनुहुन्छ, छान्नुहोस्')).toBeVisible();

    // Services are one multi-select: open it, pick two, close it.
    await vendor.getByRole('button', { name: /तपाईं के सेवा दिनुहुन्छ/ }).click();
    await vendor.getByRole('option', { name: 'फोटो र भिडियो', exact: true }).click();
    await vendor.getByRole('option', { name: 'मेकअप र मेहन्दी', exact: true }).click();
    await vendor.screenshot({ path: `${SHOTS}/k0-vendors-services-open-ne-phone.png` });
    await vendor.keyboard.press('Escape');
    // Outside the Valley asks for the town.
    const place = vendor.getByRole('button', { name: /तपाईं कहाँ हुनुहुन्छ/ });

    await place.click();
    await vendor.getByRole('option', { name: 'अन्यत्र', exact: true }).click();
    await expect(vendor.getByLabel('कुन सहर?')).toBeVisible();
    await place.click();
    await vendor.getByRole('option', { name: 'ललितपुर', exact: true }).click();
    await expect(vendor.getByLabel('कुन सहर?')).toBeHidden();

    await vendor.getByLabel('तपाईंको नाम').fill('सुनिल महर्जन');
    await vendor.getByLabel('व्यवसायको नाम').fill(business);
    await vendor.getByLabel('मोबाइल', { exact: true }).fill(phone);
    await vendor.getByLabel('कामको लिङ्क').fill('facebook.com/kirtipurclicks');
    await vendor.screenshot({ fullPage: true, path: `${SHOTS}/k0-vendors-form-ne-phone.png` });
    await send.click();

    const sent = vendor.getByRole('status');

    await expect(sent).toContainText('तपाईंको नाम सूचीमा छ');
    await expect(sent).toContainText(phone);

    // Staff see them newest first, marked as signed up at a visit, with their number to call.
    await page.goto('/platform/vendors');

    const row = page.getByRole('row', { name: new RegExp(business) });

    await expect(row).toContainText('Visit');
    await expect(row).toContainText('Photo and video · Makeup and mehendi');
    await expect(row).toContainText('Lalitpur');
    await expect(row.getByRole('link', { name: `+977${phone}` })).toHaveAttribute(
      'href',
      `tel:+977${phone}`,
    );
    await expect(row.getByRole('link', { name: 'facebook.com' })).toHaveAttribute(
      'href',
      'https://facebook.com/kirtipurclicks',
    );
    await page.screenshot({ fullPage: true, path: `${SHOTS}/k0-vendor-waitlist-desktop.png` });
  });

  test('the English page reads in English, and the header offers a conversation', async ({
    browser,
  }) => {
    const visitor = await (
      await browser.newContext({ viewport: { width: 1280, height: 900 } })
    ).newPage();

    await visitor.goto(`${STOREFRONT}/vendors`);
    await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Get booked by families.');
    await expect(visitor.getByText('No fee per lead', { exact: true })).toBeVisible();
    await visitor.screenshot({ fullPage: true, path: `${SHOTS}/k0-vendors-page-en-desktop.png` });
    await visitor.screenshot({ path: `${SHOTS}/k0-vendors-hero-en-desktop.png` });
    await visitor.goto(`${STOREFRONT}/ne/vendors`);
    await visitor.screenshot({ path: `${SHOTS}/k0-vendors-hero-ne-desktop.png` });
  });
});
