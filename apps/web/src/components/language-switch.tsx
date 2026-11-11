'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { getPathname, usePathname } from '../i18n/navigation';

const LOOK =
  'inline-flex min-h-11 items-center text-sm whitespace-nowrap text-muted transition-colors hover:text-foreground';

/**
 * The same page in the other language (decision 440). It names the language in that language,
 * "नेपाली" or "English", because a buyer looking for it may not read the one they are in.
 *
 * A plain link, loading the page afresh, because another language is another document: its
 * `lang`, its messages, its metadata. A client-side move would rebuild the root layout in the
 * browser instead, and with it the theme's inline script, which React refuses to render there.
 */
function SamePageLink() {
  const t = useTranslations('site');
  const locale = useLocale();
  const pathname = usePathname();
  const other = locale === 'en' ? 'ne' : 'en';

  return (
    // Named by its own word alone, in its own language, so what is seen is what is said (WCAG
    // 2.5.3), and a screen reader says "नेपाली" in Nepali.
    <a
      className={LOOK}
      href={getPathname({ href: pathname, locale: other })}
      hrefLang={other}
      lang={other}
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

  return (
    <Suspense fallback={<span className={LOOK}>{t('otherLanguage')}</span>}>
      <SamePageLink />
    </Suspense>
  );
}
