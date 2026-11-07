import { HydrationMarker } from '@mela/ui';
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
  alternates: { canonical: '/' },
  openGraph: { siteName: SITE_NAME, type: 'website', locale: 'en_GB', url: '/' },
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
        {/* Who is selling, on every page. An event's own Event data is emitted by its page. */}
        <script
          dangerouslySetInnerHTML={{ __html: toScriptJson(siteStructuredData()) }}
          id="site-ld"
          type="application/ld+json"
        />
        <ThemeProvider disableTransitionOnChange attribute="class" defaultTheme="dark">
          <SiteHeader />
          <div className="flex flex-1 flex-col">{children}</div>
          <SiteFooter />
        </ThemeProvider>
        <HydrationMarker />
      </body>
    </html>
  );
}
