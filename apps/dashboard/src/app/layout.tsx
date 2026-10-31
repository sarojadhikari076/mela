import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';

import './globals.css';

const bodyFont = Inter({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'TicketPulse Dashboard',
  description: 'Set up events, sell tickets and run the door.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={bodyFont.variable} suppressHydrationWarning>
      <body className="bg-background text-foreground">
        <ThemeProvider disableTransitionOnChange attribute="class">
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
