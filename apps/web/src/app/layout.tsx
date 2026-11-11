import { HydrationMarker, PendingWorkProvider, SkipLink } from '@mela/ui';
import type { Metadata, Viewport } from 'next';
import { Archivo, Space_Grotesk } from 'next/font/google';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';

import { SiteFooter } from '../components/site-footer';
import { SiteHeader } from '../components/site-header';
import { toScriptJson } from '../lib/event-structured-data';
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from '../lib/site';
import { siteStructuredData } from '../lib/site-structured-data';

import './globals.css';

const bodyFont = Space_Grotesk({ subsets: ['latin'], variable: '--font-sans' });
/**
 * Weight only. `next/font` includes just the `wght` axis by default precisely to keep the file
 * small, and `axes: ['wdth']` asked for a width axis that nothing uses — there is no
 * `font-stretch`, no `font-variation-settings` and no width utility anywhere in the repository, so
 * every byte of that axis was downloaded and ignored. It matters here because the storefront's
 * fonts are two of the requests racing the event page's cover image, which is the LCP element
 * (doc 11): the image is only 5 KB and spends its time waiting for bandwidth, not for bytes.
 */
const displayFont = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-display-face',
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${SITE_NAME}: tickets for festivals and independent events`,
    // A bare '%s' is a no-op. With the suffix here, a page sets only its own title.
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  // No canonical or share address here: every page without its own would inherit the home page's.
  openGraph: { siteName: SITE_NAME, type: 'website', locale: 'en_GB' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
    { media: '(prefers-color-scheme: light)', color: '#f5f5f5' },
  ],
};

export type RootLayoutProps = { children: ReactNode };

/** Dark first, because the artwork brings the colour, and light for anyone who prefers it. */
export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="en-GB"
      data-theme="stage"
      className={`${bodyFont.variable} ${displayFont.variable}`}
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
        <HydrationMarker />
      </body>
    </html>
  );
}
