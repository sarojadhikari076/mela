import { HydrationMarker } from '@ticketpulse/ui';
import type { Metadata } from 'next';
import { Archivo, Inter } from 'next/font/google';
import { headers } from 'next/headers';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';

import './globals.css';

const bodyFont = Inter({ subsets: ['latin'], variable: '--font-sans' });
const displayFont = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-display-face',
});

export const metadata: Metadata = {
  title: 'TicketPulse Dashboard',
  description: 'Set up events, sell tickets and run the door.',
  applicationName: 'TicketPulse',
  robots: { index: false, follow: false },
};

export type RootLayoutProps = { children: ReactNode };

export default async function RootLayout({ children }: RootLayoutProps) {
  // Set by `proxy.ts`, so the theme script runs under the page's policy.
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html
      lang="en-GB"
      className={`${bodyFont.variable} ${displayFont.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-background text-foreground">
        <ThemeProvider disableTransitionOnChange attribute="class" nonce={nonce}>
          {children}
        </ThemeProvider>
        <HydrationMarker />
      </body>
    </html>
  );
}
