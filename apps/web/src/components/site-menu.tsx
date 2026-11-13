import { Bars, Xmark } from '@gravity-ui/icons';
import { buttonVariants, Heading } from '@heroui/react';
import { Logo, ThemeSegment } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { ORGANISER_PAGES, type DashboardLinks } from '../lib/site-links';

import { LanguageSwitch } from './language-switch';
import { ORGANISER_ICONS } from './organiser-icons';
import { PageLink } from './page-link';

const ROW =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-base font-medium transition-colors outline-none hover:bg-default focus-visible:ring-2 focus-visible:ring-focus aria-[current=page]:bg-default';

const GROUP_HEADING =
  'px-3 text-xs font-semibold tracking-[0.14em] text-muted uppercase plain-heading';

const ICON_BUTTON =
  'grid size-11 place-items-center rounded-full text-muted transition-colors outline-none hover:bg-default hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus';

const MENU_ID = 'site-menu';

/** The language and the theme, which the phone's header has no room for. */
function MenuSettings() {
  const t = useTranslations('site');

  return (
    <div
      aria-label={t('nav.settings')}
      className="flex items-center justify-between gap-4 border-t border-separator pt-4"
      role="group"
    >
      <LanguageSwitch />
      <ThemeSegment
        labels={{
          theme: t('theme.theme'),
          system: t('theme.system'),
          light: t('theme.light'),
          dark: t('theme.dark'),
        }}
      />
    </div>
  );
}

export type SiteMenuProps = { links: DashboardLinks };

/**
 * Everything in the header, on a phone: the 375px header has room for the logo, My tickets and
 * this button, and nothing else (decision 581). It rises from the bottom like every sheet on a
 * phone (decision 410), with the language and the theme at its foot.
 *
 * The browser opens and closes it (the Popover API, decision 586): the button names it, a tap
 * outside or Escape closes it, and it ships no JavaScript of its own. Its shape is `.site-sheet`
 * in `globals.css`.
 */
export function SiteMenu({ links }: SiteMenuProps) {
  const t = useTranslations('site');
  const going = [
    { href: '/events', label: t('nav.whatsOn') },
    { href: '/find-tickets', label: t('myTickets') },
  ] as const;

  return (
    <>
      <button
        aria-label={t('nav.openMenu')}
        className={ICON_BUTTON}
        popoverTarget={MENU_ID}
        type="button"
      >
        <Bars aria-hidden className="size-5" />
      </button>
      <div
        aria-label={t('nav.menu')}
        className="site-popover site-sheet"
        id={MENU_ID}
        popover="auto"
        role="dialog"
      >
        <span aria-hidden className="mx-auto mb-2 block h-1 w-10 rounded-full bg-default" />
        <div className="flex items-center justify-between px-3 pb-2">
          <Logo />
          <button
            aria-label={t('nav.closeMenu')}
            className={ICON_BUTTON}
            popoverTarget={MENU_ID}
            popoverTargetAction="hide"
            type="button"
          >
            <Xmark aria-hidden className="size-4" />
          </button>
        </div>
        <div className="flex flex-col gap-6">
          <nav aria-labelledby="menu-going-out" className="flex flex-col gap-1">
            <Heading level={2} className={GROUP_HEADING} id="menu-going-out">
              {t('nav.goingOut')}
            </Heading>
            {going.map(({ href, label }) => (
              <PageLink key={href} className={ROW} href={href}>
                {label}
              </PageLink>
            ))}
          </nav>
          <nav aria-labelledby="menu-organisers" className="flex flex-col gap-1">
            <Heading level={2} className={GROUP_HEADING} id="menu-organisers">
              {t('nav.organisers')}
            </Heading>
            {ORGANISER_PAGES.map(({ href, key }) => {
              const PageIcon = ORGANISER_ICONS[key];

              return (
                <PageLink key={href} className={ROW} href={href}>
                  <PageIcon aria-hidden className="size-4 text-accent" />
                  {t(`nav.${key}`)}
                </PageLink>
              );
            })}
          </nav>
          <div className="grid grid-cols-2 gap-3">
            <a
              className={buttonVariants({ variant: 'tertiary', className: 'w-full' })}
              href={links.signIn}
            >
              {t('nav.signIn')}
            </a>
            <a className={buttonVariants({ className: 'w-full' })} href={links.signUp}>
              {t('nav.startSelling')}
            </a>
          </div>
          <MenuSettings />
        </div>
      </div>
    </>
  );
}
