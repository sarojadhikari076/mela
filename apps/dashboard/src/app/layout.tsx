import { HydrationMarker, SkipLink } from '@mela/ui';
import type { Metadata } from 'next';
import { Archivo, Inter } from 'next/font/google';
import { headers } from 'next/headers';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';

import { requestBrandColor } from '../lib/server/brand';

import './globals.css';

const bodyFont = Inter({ subsets: ['latin'], variable: '--font-sans' });
// With the width axis, for the event editor's preview, which is drawn in the Stage theme.
const displayFont = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-display-face',
});

export const metadata: Metadata = {
  title: 'Mela Dashboard',
  description: 'Set up events, sell tickets and run the door.',
  applicationName: 'Mela',
  robots: { index: false, follow: false },
};

export type RootLayoutProps = { children: ReactNode };

export default async function RootLayout({ children }: RootLayoutProps) {
  // Set by `proxy.ts`, so the theme script runs under the page's policy.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  // On the document, so HeroUI's popovers and dialogs, which portal to the body, are branded too.
  const brand = await requestBrandColor();

  return (
    <html
      lang="en-GB"
      className={`${bodyFont.variable} ${displayFont.variable}`}
      data-brand={brand}
      suppressHydrationWarning
    >
      <body className="bg-background text-foreground">
        {/* First in the body, so it is the first thing a keyboard reaches (WCAG 2.4.1). */}
        <SkipLink />
        <ThemeProvider disableTransitionOnChange attribute="class" nonce={nonce}>
          {children}
        </ThemeProvider>
        <HydrationMarker />
      </body>
    </html>
  );
}
