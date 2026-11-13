import { ChevronDown } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import { useTranslations } from 'next-intl';

import { ORGANISER_PAGES, type DashboardLinks } from '../lib/site-links';

import { ORGANISER_ICONS } from './organiser-icons';
import { PageLink } from './page-link';

const HEADER_LINK =
  'inline-flex min-h-11 items-center text-sm whitespace-nowrap text-muted transition-colors hover:text-foreground';

/** The id the button names, so the browser knows which popover it opens. */
const MENU_ID = 'organiser-menu';

export type OrganiserMenuProps = { links: DashboardLinks };

/**
 * "For organisers" in the header: the organiser pages with a line each, then Sign in and Start
 * selling (decision 581). A disclosure of links, as WAI's site-navigation pattern has it, rather
 * than an ARIA menu: these are pages to go to, and a screen reader should hear links.
 *
 * **The browser opens it, not JavaScript** (decision 586): `popovertarget` on a plain button and
 * `popover` on the panel give opening, closing on Escape and on a click outside, the top layer and
 * the button's expanded state, with nothing to download. HeroUI's Popover did the same with React
 * Aria's overlays, and put 44 KB on every page of the storefront. The panel sits under the button
 * by CSS anchor positioning, and under the header's right-hand side where a browser has none
 * (`globals.css`).
 */
export function OrganiserMenu({ links }: OrganiserMenuProps) {
  const t = useTranslations('site.nav');

  return (
    <div className="group">
      <button
        className={`${HEADER_LINK} gap-1 [anchor-name:--organiser-menu] group-has-[:popover-open]:text-foreground`}
        popoverTarget={MENU_ID}
        type="button"
      >
        {t('organisers')}
        <ChevronDown
          aria-hidden
          className="size-3.5 transition-transform duration-(--duration-base) group-has-[:popover-open]:rotate-180 motion-reduce:transition-none"
        />
      </button>
      <nav
        aria-label={t('organisersLabel')}
        className="site-popover anchored-menu"
        id={MENU_ID}
        popover="auto"
      >
        <ul className="flex flex-col">
          {ORGANISER_PAGES.map(({ href, key }) => {
            const PageIcon = ORGANISER_ICONS[key];

            return (
              <li key={href}>
                <PageLink
                  prefetchOnHover
                  className="flex items-start gap-3 rounded-lg p-3 transition-colors outline-none hover:bg-default focus-visible:ring-2 focus-visible:ring-focus aria-[current=page]:bg-default"
                  href={href}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/12 text-accent">
                    <PageIcon aria-hidden className="size-4" />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold">{t(key)}</span>
                    <span className="text-xs text-pretty text-muted">{t(`${key}Text`)}</span>
                  </span>
                </PageLink>
              </li>
            );
          })}
        </ul>
        <div className="mt-1 flex items-center justify-end gap-4 border-t border-separator px-3 pt-3 pb-1">
          <a className={HEADER_LINK} href={links.signIn}>
            {t('signIn')}
          </a>
          <a className={buttonVariants({ size: 'sm' })} href={links.signUp}>
            {t('startSelling')}
          </a>
        </div>
      </nav>
    </div>
  );
}
