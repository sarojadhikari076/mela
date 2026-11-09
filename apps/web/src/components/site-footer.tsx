import { Heading, Link, Paragraph } from '@heroui/react';
import { Logo } from '@mela/ui';
import type { Route } from 'next';
import NextLink from 'next/link';

import { LEGAL } from '../lib/legal';
import { dashboardUrl } from '../lib/site';
import { STICKY_BAR_HEIGHT } from '../lib/sticky-bar';

const COLUMNS: readonly { title: string; links: readonly { href: Route; label: string }[] }[] = [
  {
    title: 'Going out',
    links: [
      { href: '/', label: 'What’s on' },
      { href: '/find-tickets', label: 'Find my tickets' },
      { href: '/my-data', label: 'Get a copy of your data' },
    ],
  },
  {
    title: 'Organisers',
    links: [
      { href: '/organisers', label: 'Why Mela' },
      { href: '/pricing', label: 'Pricing' },
      { href: '/organisers/check-in', label: 'The door app' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/terms', label: 'Ticket terms' },
      { href: '/organiser-terms', label: 'Organiser terms' },
      { href: '/privacy', label: 'Privacy' },
      { href: '/cookies', label: 'Cookies' },
    ],
  },
];

/*
 * A footer link is 18px tall, under the 44px doc 04 asks of a touch target, and these sit in
 * stacked lists 8px apart -- fiddly for a thumb on the one part of the page a buyer reaches for
 * when something has gone wrong. The taller box applies only where the pointer is coarse, so a
 * phone gets a real target and the footer keeps its density under a mouse.
 */
const FOOTER_LINK =
  'text-muted transition-colors pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center hover:text-foreground';

/** Sellers are the organisers, so it says so wherever a buyer might look for who they paid. */
export function SiteFooter() {
  return (
    // A page with a bar pinned to the bottom of the window leaves room for it here, so the footer
    // can always be scrolled clear of it. `StickyActionBar` measures itself into the property.
    <footer
      className="border-t border-separator print:hidden"
      style={{ paddingBottom: `var(${STICKY_BAR_HEIGHT}, 0px)` }}
    >
      <div className="mx-auto grid w-full max-w-site gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))] sm:px-8">
        <div className="flex flex-col gap-3 text-sm text-muted">
          <Logo />
          <Paragraph size="sm" className="max-w-xs text-pretty text-inherit">
            Tickets for festivals and independent events, with honest all-in prices.
          </Paragraph>
          <Paragraph size="sm" className="max-w-xs text-pretty text-inherit">
            Organisers sell their own tickets. Mela issues them on their behalf.
          </Paragraph>
          {LEGAL.entityDetails && (
            <Paragraph size="sm" className="max-w-xs text-pretty text-inherit">
              {LEGAL.entityDetails}
            </Paragraph>
          )}
        </div>
        {COLUMNS.map(({ title, links }) => (
          <nav key={title} aria-label={title} className="flex flex-col gap-3 text-sm">
            <Heading
              level={2}
              className="font-sans text-sm font-semibold tracking-normal normal-case [font-stretch:100%]"
            >
              {title}
            </Heading>
            <ul className="flex flex-col gap-2">
              {links.map(({ href, label }) => (
                <li key={href}>
                  <NextLink className={FOOTER_LINK} href={href}>
                    {label}
                  </NextLink>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <nav aria-label="Your account" className="flex flex-col gap-3 text-sm">
          <Heading
            level={2}
            className="font-sans text-sm font-semibold tracking-normal normal-case [font-stretch:100%]"
          >
            Your account
          </Heading>
          <ul className="flex flex-col gap-2">
            <li>
              <Link className={FOOTER_LINK} href={dashboardUrl('/sign-in')}>
                Organiser sign in
              </Link>
            </li>
            <li>
              <Link className={FOOTER_LINK} href={dashboardUrl()}>
                Start selling
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
