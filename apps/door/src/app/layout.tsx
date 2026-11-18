import { HydrationMarker, SkipLink } from '@mela/ui';
import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Devanagari } from 'next/font/google';
import type { ReactNode } from 'react';

import { ServiceWorker } from '../components/service-worker';
import { LanguageProvider } from '../i18n/language';

import './globals.css';

const bodyFont = Inter({ subsets: ['latin'], variable: '--font-body-face' });
/**
 * Nepali, behind Inter, as the dashboard has it (decisions 442 and 795): a gate in Nepal reads the
 * app in Nepali, and the phone's own Devanagari face differs on every phone. Its `unicode-range`
 * fetches it only where Nepali is drawn, so English costs nothing.
 */
const nepaliFont = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  variable: '--font-devanagari-face',
  preload: false,
});

export const metadata: Metadata = {
  title: 'Mela Door',
  description: 'Scan tickets and find guests at the door, with or without signal.',
  applicationName: 'Mela Door',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Door', statusBarStyle: 'black' },
};

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export type RootLayoutProps = { children: ReactNode };

/** Always dark, because it's held up at a door at night. */
export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en-GB" className={`dark ${bodyFont.variable} ${nepaliFont.variable}`}>
      <body className="flex min-h-dvh flex-col bg-background text-foreground">
        {/* First in the body, so it is the first thing a keyboard reaches (WCAG 2.4.1). */}
        <SkipLink />
        <LanguageProvider>{children}</LanguageProvider>
        <ServiceWorker />
        <HydrationMarker />
      </body>
    </html>
  );
}
