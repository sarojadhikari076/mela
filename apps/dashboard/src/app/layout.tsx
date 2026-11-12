import { LANGUAGE_LOCALES } from '@mela/i18n';
import { HydrationMarker, SkipLink } from '@mela/ui';
import type { Metadata } from 'next';
import { Archivo, Inter, Noto_Sans_Devanagari } from 'next/font/google';
import { headers } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';

import { requestBrandColor } from '../lib/server/brand';

import './globals.css';

const bodyFont = Inter({ subsets: ['latin'], variable: '--font-body-face' });
/**
 * Nepali, behind Inter, for the letters it doesn't have (decision 442). Only the Devanagari
 * subset, so a browser fetches it only for a page with Nepali on it.
 */
const nepaliFont = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  variable: '--font-devanagari-face',
  // Its `unicode-range` fetches it only where Nepali is drawn; a preload would cost every English
  // page its bytes before first paint.
  preload: false,
});
// With the width axis, for the event editor's preview, which is drawn in the Stage theme.
const displayFont = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-display-face',
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('nav');

  return {
    title: t('dashboardTitle'),
    description: t('dashboardDescription'),
    applicationName: 'Mela',
    robots: { index: false, follow: false },
  };
}

export type RootLayoutProps = { children: ReactNode };

export default async function RootLayout({ children }: RootLayoutProps) {
  // Set by `proxy.ts`, so the theme script runs under the page's policy.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  // On the document, so HeroUI's popovers and dialogs, which portal to the body, are branded too.
  const brand = await requestBrandColor();
  // The account's, or this browser's before signing in (`i18n/request.ts`).
  const locale = await getLocale();

  return (
    <html
      lang={LANGUAGE_LOCALES[locale]}
      className={`${bodyFont.variable} ${displayFont.variable} ${nepaliFont.variable}`}
      data-brand={brand}
      suppressHydrationWarning
    >
      <body className="bg-background text-foreground">
        {/* First in the body, so it is the first thing a keyboard reaches (WCAG 2.4.1). */}
        <SkipLink />
        <NextIntlClientProvider>
          <ThemeProvider disableTransitionOnChange attribute="class" nonce={nonce}>
            {children}
          </ThemeProvider>
        </NextIntlClientProvider>
        <HydrationMarker />
      </body>
    </html>
  );
}
