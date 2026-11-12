import { Logo, PageRail, ThemeSegment } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { AppLink } from './app-link';
import { LanguageSwitch } from './language-switch';

const LINKS = [
  // Wide screens only: a 375 px header has no room left, and a phone reaches it from the home page.
  { href: '/events', label: 'events', wide: true },
  { href: '/organisers', label: 'forOrganisers', wide: true },
  { href: '/pricing', label: 'pricing', wide: true },
  { href: '/find-tickets', label: 'myTickets', wide: false },
] as const;

export function SiteHeader() {
  const t = useTranslations('site');

  return (
    <header className="sticky top-0 z-30 border-b border-separator bg-background/90 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex h-14 w-full max-w-site items-center justify-between gap-4 px-4 sm:px-8">
        <AppLink prefetchOnHover aria-label={t('home')} className="rounded-md" href="/">
          <Logo />
        </AppLink>
        <div className="flex items-center gap-4 sm:gap-6">
          <nav aria-label={t('mainNav')}>
            <ul className="flex items-center gap-4 sm:gap-6">
              {LINKS.map(({ href, label, wide }) => (
                <li key={href} className={wide ? 'hidden sm:block' : undefined}>
                  {/*
                    Doc 04 asks 44px of a touch target, and a bare `text-sm` link is 18px tall.
                    The header is already 56px, so the taller box costs no layout and moves no
                    text: it only gives a thumb something to hit.
                  */}
                  <AppLink
                    prefetchOnHover
                    className="inline-flex min-h-11 items-center text-sm whitespace-nowrap text-muted transition-colors hover:text-foreground"
                    href={href}
                  >
                    {t(label)}
                  </AppLink>
                </li>
              ))}
              <li>
                <LanguageSwitch />
              </li>
            </ul>
          </nav>
          <ThemeSegment
            labels={{
              theme: t('theme.theme'),
              system: t('theme.system'),
              light: t('theme.light'),
              dark: t('theme.dark'),
            }}
          />
        </div>
      </div>
      <PageRail />
    </header>
  );
}
