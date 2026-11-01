import type { Metadata } from 'next';
import { Archivo, Space_Grotesk } from 'next/font/google';
import type { ReactNode } from 'react';

import './globals.css';

const bodyFont = Space_Grotesk({ subsets: ['latin'], variable: '--font-sans' });
const displayFont = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-display-face',
});

export const metadata: Metadata = {
  title: 'TicketPulse',
  description: 'Tickets for festivals and independent events, with honest all-in prices.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-GB"
      data-theme="stage"
      className={`dark ${bodyFont.variable} ${displayFont.variable}`}
    >
      <body className="bg-background text-foreground">{children}</body>
    </html>
  );
}
