import { Logo, ThemeSegment } from '@ticketpulse/ui';
import Link from 'next/link';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-separator bg-background/90 backdrop-blur-sm">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-8">
        <Link aria-label="TicketPulse home" className="rounded-md" href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-4">
          <Link
            className="text-sm whitespace-nowrap text-muted hover:text-foreground"
            href="/find-tickets"
          >
            My tickets
          </Link>
          <ThemeSegment />
        </div>
      </div>
    </header>
  );
}
