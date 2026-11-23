import { Logo, PageRail, ThemeSegment } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { salesContact } from '../lib/contact';
import { dashboardUrl } from '../lib/site';
import type { DashboardLinks } from '../lib/site-links';

import { AccountLink } from './account-link';
import { AppLink } from './app-link';
import { LanguageSwitch } from './language-switch';
import { OrganiserActions } from './organiser-actions';
import { OrganiserMenu } from './organiser-nav';
import { SiteMenu } from './site-menu';

/*
 * Doc 04 asks 44px of a touch target, and a bare `text-sm` link is 18px tall. The header is
 * already 56px, so the taller box costs no layout and moves no text: it only gives a thumb
 * something to hit.
 */
const LINK =
  'inline-flex min-h-11 items-center text-sm whitespace-nowrap text-muted transition-colors hover:text-foreground';

/**
 * Two shapes, by width (decision 581). From a tablet up: the links, For organisers' menu, the
 * language and the theme, with Sign in and Start selling on the organiser pages from a laptop up.
 * On a phone: the logo, My tickets, which a buyer at a gate needs in one tap, and a menu with the
 * rest.
 */
export function SiteHeader() {
  const t = useTranslations('site');
  // Read here, on the server: the dashboard's address is not in the client's environment.
  const links: DashboardLinks = {
    signUp: dashboardUrl(),
    signIn: dashboardUrl('/sign-in'),
    whatsapp: salesContact().whatsapp,
  };
  const themeLabels = {
    theme: t('theme.theme'),
    system: t('theme.system'),
    light: t('theme.light'),
    dark: t('theme.dark'),
  };

  return (
    <header className="sticky top-0 z-30 border-b border-separator bg-background/90 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex h-14 w-full max-w-site items-center justify-between gap-4 px-4 sm:px-8">
        <AppLink prefetchOnHover aria-label={t('home')} className="rounded-md" href="/">
          <Logo />
        </AppLink>
        <div className="flex items-center gap-3 md:gap-5">
          <nav aria-label={t('mainNav')} className="hidden md:block">
            <ul className="flex items-center gap-5">
              <li>
                <AppLink prefetchOnHover className={LINK} href="/events">
                  {t('events')}
                </AppLink>
              </li>
              <li>
                <OrganiserMenu links={links} />
              </li>
              <li>
                <AppLink prefetchOnHover className={LINK} href="/pricing">
                  {t('pricing')}
                </AppLink>
              </li>
              <li>
                <AppLink prefetchOnHover className={LINK} href="/find-tickets">
                  {t('myTickets')}
                </AppLink>
              </li>
              <li>
                <LanguageSwitch />
              </li>
            </ul>
          </nav>
          <div className="hidden md:block">
            <ThemeSegment labels={themeLabels} />
          </div>
          <OrganiserActions links={links} />
          <AppLink prefetchOnHover className={`${LINK} md:hidden`} href="/find-tickets">
            {t('myTickets')}
          </AppLink>
          <AccountLink />
          <div className="md:hidden">
            <SiteMenu links={links} />
          </div>
        </div>
      </div>
      <PageRail />
    </header>
  );
}
