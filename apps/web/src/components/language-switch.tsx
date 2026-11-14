'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Suspense, type MouseEvent } from 'react';

import { getPathname, usePathname } from '../i18n/navigation';

const LOOK =
  'inline-flex min-h-11 items-center text-sm whitespace-nowrap text-muted transition-colors hover:text-foreground';

/**
 * On an English page the link reads "नेपाली", and in the page's own faces that one word would fetch
 * the 120 KB Nepali web font ahead of every English page's content (doc 11's LCP). Every phone and
 * computer has a Devanagari face of its own, so the word is drawn in the system's, and the web
 * font is fetched only by a page with Nepali in it.
 */
function lookFor(other: string): string {
  return other === 'ne' ? `${LOOK} [font-family:system-ui,sans-serif]` : LOOK;
}

/**
 * The same page in the other language (decision 440). It names the language in that language,
 * "नेपाली" or "English", because a buyer looking for it may not read the one they are in.
 *
 * A plain link, loading the page afresh, because another language is another document: its
 * `lang`, its messages, its metadata. A client-side move would rebuild the root layout in the
 * browser instead, and with it the theme's inline script, which React refuses to render there.
 */
/**
 * The address's query and fragment go along, read as the link is followed: a ticket link's token
 * is the fragment (`/orders/CODE#token`), and a payment coming back from 3-D Secure names itself in
 * the query, so without them the same page in the other language couldn't open the order, or
 * would forget the payment. Neither is known to the server, and the fragment changes after load.
 */
function keepWhereTheyAre(event: MouseEvent<HTMLAnchorElement>): void {
  const link = event.currentTarget;
  const { search, hash } = window.location;

  link.href =
    new URL(link.getAttribute('href') ?? '', window.location.href).pathname + search + hash;
}

function SamePageLink() {
  const t = useTranslations('site');
  const locale = useLocale();
  const pathname = usePathname();
  const other = locale === 'en' ? 'ne' : 'en';

  return (
    // Named by its own word alone, in its own language, so what is seen is what is said (WCAG
    // 2.5.3), and a screen reader says "नेपाली" in Nepali.
    <a
      className={lookFor(other)}
      href={getPathname({ href: pathname, locale: other })}
      hrefLang={other}
      lang={other}
      onAuxClick={keepWhereTheyAre}
      onClick={keepWhereTheyAre}
    >
      {t('otherLanguage')}
    </a>
  );
}

/**
 * The link reads the page's address, which a page built ahead for any event (`/e/[slug]`) only
 * knows in the browser. Behind its own boundary it can wait for that without holding the page
 * back; until then the same words stand in its place, so the header never moves.
 */
export function LanguageSwitch() {
  const t = useTranslations('site');
  const other = useLocale() === 'en' ? 'ne' : 'en';

  return (
    <Suspense fallback={<span className={lookFor(other)}>{t('otherLanguage')}</span>}>
      <SamePageLink />
    </Suspense>
  );
}
