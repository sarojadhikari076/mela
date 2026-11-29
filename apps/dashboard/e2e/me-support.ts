import {
  clearTexts,
  emailedCode,
  expect,
  readText,
  STOREFRONT,
  typeCode,
  withLock,
  type Page,
} from './support';

/**
 * The storefront's signed-in area, `/me` (ADR 0015): where a family plans its functions, keeps its
 * contacts and answers invitations. Signing in there is the one way every app has: a code to an
 * address or a mobile.
 */
type Language = 'en' | 'ne';

/** Who signs in: a seeded or new address, or a Nepali mobile, whose code is texted. */
export type Taker = { email: string } | { mobile: string };

const WORDS = {
  en: {
    byPhone: 'Mobile',
    email: 'Email address',
    phone: 'Mobile number',
    sendEmail: 'Email me a code',
    sendPhone: 'Text me a code',
  },
  ne: {
    byPhone: 'मोबाइल',
    email: 'इमेल ठेगाना',
    phone: 'मोबाइल नम्बर',
    sendEmail: 'मलाई कोड इमेल गर्नुहोस्',
    sendPhone: 'मलाई कोड SMS गर्नुहोस्',
  },
} as const;

/** An address on the storefront in the language's own prefix: English has none. */
export function storefrontUrl(path: string, language: Language = 'en'): string {
  return `${STOREFRONT}${language === 'ne' ? '/ne' : ''}${path}`;
}

/** The part of a storefront address a sign-in sends someone back to: no origin, no language. */
export function nextOf(url: string): string {
  return new URL(url).pathname.replace(/^\/ne(?=\/)/, '');
}

/**
 * Signs in on the storefront's `/sign-in` and waits to be sent on to `next`, as a family does when
 * a link to a function brings it there signed out. A mobile's code is texted (locked by number,
 * since a seeded number gets one code a minute); an address's is emailed (locked by address).
 * A mobile signs in in Nepali, where its country is Nepal.
 */
export async function signInToMe(
  page: Page,
  who: Taker,
  { next = '/me', language = 'en' }: { next?: string; language?: Language } = {},
): Promise<void> {
  const words = WORDS[language];
  const key = 'mobile' in who ? who.mobile : who.email;

  // Already on the sign-in page when a signed-out link sent them there, with its own way back.
  if (!new URL(page.url()).pathname.endsWith('/sign-in')) {
    await page.goto(storefrontUrl(`/sign-in?next=${encodeURIComponent(next)}`, language));
  }

  // Visible fields only: Next.js keeps a page it left mounted and hidden, so a sign-in page shown
  // a second time can have a hidden twin (decision 1137).
  await withLock(key, async () => {
    let tries = 0;

    await expect(async () => {
      // A second try starts the form again, which a spent or slow code left on its second step.
      if ((tries += 1) > 1) {
        await page.reload();
      }

      if ('mobile' in who) {
        const inbox = `977${who.mobile}@sms.localhost`;

        await page.getByRole('radio', { name: words.byPhone }).click();
        await clearTexts(page, inbox);
        await page.getByLabel(words.phone).filter({ visible: true }).fill(who.mobile);
        await page.getByRole('button', { name: words.sendPhone }).click();
        await typeCode(page, await readText(page, inbox, /^(\d{6}) /));
      } else {
        await clearTexts(page, who.email);
        await page.getByLabel(words.email).filter({ visible: true }).fill(who.email);
        await page.getByRole('button', { name: words.sendEmail }).click();
        await typeCode(page, await emailedCode(page, who.email));
      }

      await page.waitForURL((url) => !url.pathname.endsWith('/sign-in'), { timeout: 15_000 });
    }).toPass({ intervals: [65_000], timeout: 200_000 });
  });
}

/** Opens one of a function's tabs, as its strip of tabs does. */
export async function openFunctionTab(page: Page, name: string): Promise<void> {
  const tab = page
    .getByRole('navigation', { name: /The function’s pages|कार्यक्रमका पृष्ठ/ })
    .getByRole('link', { name });

  await tab.click();
  // Its page is the current one before a step reloads it or reads it.
  await expect(tab).toHaveAttribute('aria-current', 'page');
}
