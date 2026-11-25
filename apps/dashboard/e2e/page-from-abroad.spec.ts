import path from 'node:path';

import { openAsHost } from './family-support';
import { openFunctionTab } from './mine-support';
import { expect, followLink, proveFamilyNumber, test } from './support';

/**
 * The page from abroad (doc 22, P2e; decisions 958 to 965), as a family and a grandson in Tokyo
 * use it: the host finds the page open with its stream and how to send sagun, and adds the
 * family's QR; the grandson opens the shared link in his own clock, in English, and sends a
 * blessing; the host lets it through, and the hall's screen shows it. The seeded Shresthas'
 * wedding at Utsav (`seed/palace-abroad.ts`); screenshots of each new screen at 375 and 1440 px.
 */
const SHOTS = 'test-results/screenshots';
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1440, height: 900 };
const TV = { width: 1920, height: 1080 };
/** The Shresthas' number in the seed (`palace-bookings.ts`). */
const HOST = '9841000001';
const QR_IMAGE = path.resolve(import.meta.dirname, 'fixtures/photo.jpg');
const BLESSING = 'Badhai cha! Watching from Shinjuku with the whole family.';

test.use({ storageState: { cookies: [], origins: [] } });

test('a grandson abroad watches, sends a blessing, and the hall’s screen shows it', async ({
  browser,
}) => {
  test.setTimeout(300_000);

  // The host, on their phone: the page from abroad from their booking.
  const host = await (await browser.newContext({ viewport: PHONE })).newPage();

  // Their function in Mine, signed in by their number; the page from abroad's settings open on
  // the storefront until Phase A's A6, by its own code (decision 1125).
  await openAsHost(host, HOST, 'Shrestha family');
  await openFunctionTab(host, 'बुकिङ');
  await followLink(host, host.getByRole('link', { name: 'विदेशबाट हेर्ने पृष्ठ खोल्नुहोस्' }));
  await proveFamilyNumber(host, HOST);
  await expect(
    host.getByRole('heading', { level: 1, name: 'Shrestha family को विदेशबाट हेर्ने पेज' }),
  ).toBeVisible();
  await expect(host.getByRole('switch', { name: /पेज खोल्नुहोस्/ })).toBeChecked();

  // The family's own QR, straight to storage and re-encoded (decision 963).
  await host.locator('input[type="file"]').setInputFiles(QR_IMAGE);
  await expect(host.getByRole('img', { name: 'परिवारको सगुनको QR' })).toBeVisible();
  await host.screenshot({ fullPage: true, path: `${SHOTS}/p2e-host-page-phone.png` });
  await host.setViewportSize(DESKTOP);
  await host.screenshot({ fullPage: true, path: `${SHOTS}/p2e-host-page-desktop.png` });
  await host.setViewportSize(PHONE);

  const link = (await host.getByText(/\/ne\/a\/[\w-]{22}$/).textContent()) ?? '';

  expect(link).toMatch(/\/ne\/a\/[\w-]{22}$/);

  // The grandson in Tokyo: the Nepali page the family shared, then English, in his own clock.
  const tokyo = await browser.newContext({ viewport: PHONE, timezoneId: 'Asia/Tokyo' });
  const grandson = await tokyo.newPage();

  await grandson.goto(link);
  await expect(
    grandson.getByRole('heading', { level: 1, name: 'Shrestha family को विवाह' }),
  ).toBeVisible();
  await grandson.screenshot({ fullPage: true, path: `${SHOTS}/p2e-abroad-page-ne-phone.png` });
  await followLink(grandson, grandson.getByRole('link', { name: 'English' }));
  await expect(
    grandson.getByRole('heading', { level: 1, name: 'Shrestha family’s Wedding' }),
  ).toBeVisible();
  await expect(grandson.getByText(/in Nepal/)).toBeVisible();
  await expect(grandson.getByText(/where you are/)).toBeVisible();
  await expect(grandson.getByRole('link', { name: 'Watch live' })).toHaveAttribute(
    'href',
    /^https:\/\/www\.youtube\.com\//,
  );
  await expect(
    grandson.getByText('Mela doesn’t collect or forward money', { exact: false }),
  ).toBeVisible();
  // Never the booking's money.
  await expect(grandson.getByText(/Rs\s?[\d,]+/)).toHaveCount(0);

  await grandson.getByLabel('Your name').fill('Kenji, Tokyo');
  await grandson.getByLabel('Your blessing').fill(BLESSING);
  await grandson.getByRole('button', { name: 'Send blessing' }).click();
  await expect(
    grandson.getByText('Your blessing is with the family.', { exact: false }),
  ).toBeVisible();
  await grandson.screenshot({ fullPage: true, path: `${SHOTS}/p2e-abroad-page-en-phone.png` });
  await grandson.setViewportSize(DESKTOP);
  await grandson.screenshot({ fullPage: true, path: `${SHOTS}/p2e-abroad-page-en-desktop.png` });

  // The host lets it through.
  await host.reload();
  await host.getByRole('button', { name: 'Kenji, Tokyo को शुभकामना देखाउनुहोस्' }).click();
  await expect(
    host.getByRole('listitem').filter({ hasText: BLESSING }).getByText('देखिएको'),
  ).toBeVisible();

  // The hall's screen, on the TV: the family's name, and the blessings it was let show.
  const tv = await (await browser.newContext({ viewport: TV })).newPage();

  await tv.goto(`${link}/screen`);
  await expect(tv.getByText('Shrestha family को विवाहका लागि शुभकामना')).toBeVisible();
  await expect(tv.locator('blockquote')).toBeVisible();
  await expect(tv.getByText('Cheap flights')).toHaveCount(0);
  await tv.screenshot({ path: `${SHOTS}/p2e-hall-screen-tv.png` });
  await tv.setViewportSize(PHONE);
  await tv.screenshot({ path: `${SHOTS}/p2e-hall-screen-phone.png` });
});
