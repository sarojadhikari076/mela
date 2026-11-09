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
 * **44px is the size of a control, not of a word in a list**, and that is the distinction two
 * goes at this got wrong. Doc 04 asks 44px of a touch target, so a phone first got 44px links on
 * top of the list's own 8px -- a 52px pitch -- and then 44px with the gap taken away. Both are
 * wrong for the same reason: a footer link is 18px of text, so a 44px box pads it with 13px of
 * nothing above and below, and the space *between* two links ends up larger than the space
 * between a heading and the list it belongs to. The grouping inverts, and the column reads as a
 * scatter of links rather than three lists.
 *
 * WCAG 2.2 has the right size for this: 2.5.8 Target Size (Minimum, AA) asks **24px**, and it is
 * the criterion written for exactly this case -- text links packed into a list. 2.5.5's 44px is
 * AAA and is what buttons, nav items and the header's controls use.
 *
 * So the box is 24px at every pointer and the list keeps its 8px: a 32px pitch that is the same
 * on a phone and under a mouse, sits inside the heading's 12px, and can be seen by resizing a
 * window -- which a `pointer-coarse` rule cannot, so nobody can check it on the machine they are
 * building on.
 */
const FOOTER_LIST = 'flex flex-col gap-2';

const FOOTER_LINK =
  'inline-flex min-h-6 items-center text-muted transition-colors hover:text-foreground';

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
            <ul className={FOOTER_LIST}>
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
          <ul className={FOOTER_LIST}>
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
