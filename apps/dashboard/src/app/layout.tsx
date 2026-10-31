import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';

import './globals.css';

const bodyFont = Inter({ subsets: ['latin'], variable: '--font-sans' });

// HeroUI's dark theme needs a class on <html>. This runs before the first paint, so a dark
// system theme doesn't flash light, and it adds no client code to every page.
const FOLLOW_SYSTEM_THEME = `
  const query = matchMedia('(prefers-color-scheme: dark)');
  const apply = () => document.documentElement.classList.toggle('dark', query.matches);
  apply();
  query.addEventListener('change', apply);
`;

export const metadata: Metadata = {
  title: 'TicketPulse Dashboard',
  description: 'Set up events, sell tickets and run the door.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={bodyFont.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: FOLLOW_SYSTEM_THEME }} />
      </head>
      <body className="bg-background text-foreground">{children}</body>
    </html>
  );
}
