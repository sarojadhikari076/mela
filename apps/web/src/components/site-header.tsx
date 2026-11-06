import { Logo, ThemeSegment } from '@ticketpulse/ui';
import type { Route } from 'next';
import Link from 'next/link';

const LINKS: readonly { href: Route; label: string; wide?: boolean }[] = [
  { href: '/organisers', label: 'For organisers', wide: true },
  { href: '/pricing', label: 'Pricing', wide: true },
  { href: '/find-tickets', label: 'My tickets' },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-separator bg-background/90 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex h-14 w-full max-w-site items-center justify-between gap-4 px-4 sm:px-8">
        <Link aria-label="TicketPulse home" className="rounded-md" href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-4 sm:gap-6">
          <nav aria-label="Main">
            <ul className="flex items-center gap-4 sm:gap-6">
              {LINKS.map(({ href, label, wide }) => (
                <li key={href} className={wide ? 'hidden sm:block' : undefined}>
                  <Link
                    className="text-sm whitespace-nowrap text-muted transition-colors hover:text-foreground"
                    href={href}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <ThemeSegment />
        </div>
      </div>
    </header>
  );
}
