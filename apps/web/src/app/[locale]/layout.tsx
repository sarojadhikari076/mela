import type { Language } from '@mela/contracts';
import { HydrationMarker, PendingWorkProvider, SkipLink } from '@mela/ui';
import type { Metadata, Viewport } from 'next';
import { Archivo, Noto_Sans_Devanagari, Space_Grotesk } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';

import { SiteFooter } from '../../components/site-footer';
import { SiteHeader } from '../../components/site-header';
import { clientMessages } from '../../i18n/client-messages';
import { routing } from '../../i18n/routing';
import { toScriptJson } from '../../lib/event-structured-data';
import { siteShareImage } from '../../lib/share-image';
import { SITE_DESCRIPTION, SITE_NAME, siteOpenGraph, siteUrl } from '../../lib/site';
import { siteStructuredData } from '../../lib/site-structured-data';

import '../globals.css';

const bodyFont = Space_Grotesk({ subsets: ['latin'], variable: '--font-body-face' });
/**
 * With the width axis: the Stage theme sets `h1` and `h2` at 125% width (`theme.css`, doc 04),
 * and without the axis a browser draws them at normal width. Decision 423.
 */
const displayFont = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-display-face',
});

/**
 * Nepali, behind both faces, for the letters neither has (decision 440). Not preloaded: its
 * `unicode-range` is Devanagari's alone, so a browser fetches it only for a page with Nepali on
 * it, while a preload would put it ahead of every English page's first paint (doc 11's LCP).
 */
const nepaliFont = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  variable: '--font-devanagari-face',
  preload: false,
});

/** As `<html lang>` names each language. Share cards name them in `siteOpenGraph`. */
const HTML_LANG: Record<Language, string> = { en: 'en-GB', ne: 'ne-NP' };

/** Every language is rendered ahead, as the pages under it are. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations('site');

  return {
    metadataBase: new URL(siteUrl()),
    title: {
      default: t('title'),
      // A bare '%s' is a no-op. With the suffix here, a page sets only its own title.
      template: `%s · ${SITE_NAME}`,
    },
    description: locale === 'en' ? SITE_DESCRIPTION : t('description'),
    applicationName: SITE_NAME,
    // No canonical or share address here: every page without its own would inherit the home
    // page's. Only a page with no `openGraph` of its own sees this one, so the pages that set
    // theirs spread the same fields in (`pageAddresses` and the event page). Next copies the
    // image into `twitter:image` itself, when `twitter` names none.
    openGraph: { ...siteOpenGraph(locale), images: [siteShareImage(locale)] },
    twitter: { card: 'summary_large_image' },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
    { media: '(prefers-color-scheme: light)', color: '#f5f5f5' },
  ],
};

export type RootLayoutProps = { children: ReactNode };

/**
 * Dark first, because the artwork brings the colour, and light for anyone who prefers it. The
 * language is the address's (decision 440), so `lang` and every message follow it.
 */
export default async function RootLayout({ children }: RootLayoutProps) {
  const locale = await getLocale();

  return (
    <html
      lang={HTML_LANG[locale]}
      data-theme="stage"
      className={`${bodyFont.variable} ${displayFont.variable} ${nepaliFont.variable}`}
      suppressHydrationWarning
    >
      <body className="flex min-h-dvh flex-col bg-background text-foreground">
        {/* First in the body, so it is the first thing a keyboard reaches (WCAG 2.4.1). */}
        <SkipLink />
        {/* Who is selling, on every page. An event's own Event data is emitted by its page. */}
        <script
          dangerouslySetInnerHTML={{ __html: toScriptJson(siteStructuredData()) }}
          id="site-ld"
          type="application/ld+json"
        />
        <NextIntlClientProvider messages={clientMessages(await getMessages())}>
          <ThemeProvider disableTransitionOnChange attribute="class" defaultTheme="dark">
            {/*
            Around the header and the page both: the rail lives in the header, and the things that
            report to it -- a link in the nav, an event card, the checkout changing its mind --
            are below it.
          */}
            <PendingWorkProvider>
              <SiteHeader />
              {/*
            The anchor lives on this wrapper rather than on a `main`, which is the one difference
            from the dashboard and the door app. Every storefront route renders its own `main`, so
            an id per route is an id that a new route can forget; the wrapper is the only element
            that is always here, so the link can never dangle.
          */}
              <div className="flex flex-1 flex-col" id="main">
                {children}
              </div>
              <SiteFooter />
            </PendingWorkProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
        <HydrationMarker />
      </body>
    </html>
  );
}
