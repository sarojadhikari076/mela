import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';

import { ServiceWorker } from '../components/service-worker';
import './globals.css';
import { HydrationMarker } from '@ticketpulse/ui';

const bodyFont = Inter({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'TicketPulse Door',
  description: 'Scan tickets and find guests at the door, with or without signal.',
  applicationName: 'TicketPulse Door',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Door', statusBarStyle: 'black' },
};

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

/** Always dark, because it's held up at a door at night. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={`dark ${bodyFont.variable}`}>
      <body className="flex min-h-dvh flex-col bg-black text-white">
        {children}
        <ServiceWorker />
        <HydrationMarker />
      </body>
    </html>
  );
}
