import { Logo, PageRail, ThemeSegment } from '@mela/ui';
import type { Route } from 'next';
import Link from 'next/link';

import { AppLink } from './app-link';

const LINKS: readonly { href: Route; label: string; wide?: boolean }[] = [
  { href: '/organisers', label: 'For organisers', wide: true },
  { href: '/pricing', label: 'Pricing', wide: true },
  { href: '/find-tickets', label: 'My tickets' },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-separator bg-background/90 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex h-14 w-full max-w-site items-center justify-between gap-4 px-4 sm:px-8">
        <Link aria-label="Mela home" className="rounded-md" href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-4 sm:gap-6">
          <nav aria-label="Main">
            <ul className="flex items-center gap-4 sm:gap-6">
              {LINKS.map(({ href, label, wide }) => (
                <li key={href} className={wide ? 'hidden sm:block' : undefined}>
                  {/*
                    Doc 04 asks 44px of a touch target, and a bare `text-sm` link is 18px tall.
                    The header is already 56px, so the taller box costs no layout and moves no
                    text: it only gives a thumb something to hit.
                  */}
                  <AppLink
                    className="inline-flex min-h-11 items-center text-sm whitespace-nowrap text-muted transition-colors hover:text-foreground"
                    href={href}
                  >
                    {label}
                  </AppLink>
                </li>
              ))}
            </ul>
          </nav>
          <ThemeSegment />
        </div>
      </div>
      <PageRail />
    </header>
  );
}
