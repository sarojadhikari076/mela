import type { Metadata } from 'next';
import { Archivo, Space_Grotesk } from 'next/font/google';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';

import { SiteFooter } from '../components/site-footer';
import { SiteHeader } from '../components/site-header';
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

/** Dark first, because the artwork brings the colour, and light for anyone who prefers it. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-GB"
      data-theme="stage"
      className={`${bodyFont.variable} ${displayFont.variable}`}
      suppressHydrationWarning
    >
      <body className="flex min-h-dvh flex-col bg-background text-foreground">
        <ThemeProvider disableTransitionOnChange attribute="class" defaultTheme="dark">
          <SiteHeader />
          <div className="flex flex-1 flex-col">{children}</div>
          <SiteFooter />
        </ThemeProvider>
      </body>
    </html>
  );
}
