import { clearTexts, expect, readText, withNumberLock, type Page } from './support';

/**
 * Mine's browser steps (ADR 0014; decisions 1123 and 1125): signing in on the dashboard by a code
 * texted to a mobile, as a family does, and a function's tabs.
 */
const BY_CODE = {
  en: { withCode: 'Use a code instead', phone: 'Mobile number', send: 'Send me a code' },
  ne: { withCode: 'बरु कोडबाट', phone: 'मोबाइल नम्बर', send: 'मलाई कोड पठाउनुहोस्' },
} as const;

/**
 * Signs in on the dashboard's sign-in page by a code texted to a Nepali mobile, as a family does
 * (decision 1123), in the language chosen beside the logo, which a new account is made in. Locked
 * by number, as `proveFamilyNumber` is, since a seeded number gets one code a minute.
 */
export async function signInByMobile(
  page: Page,
  mobile: string,
  language: 'en' | 'ne' = 'en',
): Promise<void> {
  const inbox = `977${mobile}@sms.localhost`;
  const words = BY_CODE[language];

  if (language === 'ne') {
    // Already Nepali when a Nepali page's link brought them (decision 1125); chosen here if not.
    await page.getByRole('radio', { name: 'नेपाली' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/[\u0900-\u097F]/);
  }

  await withNumberLock(mobile, async () => {
    let tries = 0;

    await expect(async () => {
      // A second try starts the form again, which a spent or slow code left on its second step.
      if ((tries += 1) > 1) {
        await page.reload();
      }

      // Sign-in opens on the code for someone headed into Mine, on the password otherwise.
      const toCode = page.getByRole('button', { name: words.withCode });
      const phone = page.getByLabel(words.phone);

      await expect(toCode.or(phone).first()).toBeVisible();

      if (await toCode.isVisible()) {
        await toCode.click();
      }

      await clearTexts(page, inbox);
      await phone.fill(mobile);
      await page.getByRole('button', { name: words.send }).click();

      const code = await readText(page, inbox, /^(\d{6}) /);

      await page
        .getByRole('textbox', { name: /6-digit code|६ अङ्कको कोड/ })
        .first()
        .click();
      await page.keyboard.type(code);
      await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'), { timeout: 15_000 });
    }).toPass({ intervals: [65_000], timeout: 200_000 });
  });
}

/** Opens one of a function's tabs in Mine, as its strip of tabs does (A3). */
export async function openFunctionTab(page: Page, name: string): Promise<void> {
  const tab = page
    .getByRole('navigation', { name: /The function’s pages|कार्यक्रमका पृष्ठ/ })
    .getByRole('link', { name });

  await tab.click();
  // Its page is the current one before a step reloads it or reads it.
  await expect(tab).toHaveAttribute('aria-current', 'page');
}
