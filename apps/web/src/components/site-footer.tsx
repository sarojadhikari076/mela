import { Heading, Link, Paragraph } from '@heroui/react';
import { Logo } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { salesContact, socialLinks } from '../lib/contact';
import { LEGAL } from '../lib/legal';
import { dashboardUrl } from '../lib/site';
import { STICKY_BAR_HEIGHT } from '../lib/sticky-bar';

import { AppLink } from './app-link';

/** Each column's heading and links, named by their keys in `site.footer`. */
const COLUMNS = [
  {
    title: 'goingOut',
    links: [
      { href: '/', label: 'whatsOn' },
      { href: '/find-tickets', label: 'findTickets' },
      { href: '/my-data', label: 'myData' },
      { href: '/complaints', label: 'complaints' },
    ],
  },
  {
    title: 'organisers',
    links: [
      { href: '/organisers', label: 'whyMela' },
      { href: '/organisers/payments', label: 'payments' },
      { href: '/organisers/box-office', label: 'boxOffice' },
      { href: '/organisers/check-in', label: 'doorApp' },
      { href: '/pricing', label: 'pricing' },
      { href: '/palaces', label: 'palaces' },
    ],
  },
  {
    title: 'legal',
    links: [
      { href: '/terms', label: 'ticketTerms' },
      { href: '/organiser-terms', label: 'organiserTerms' },
      { href: '/privacy', label: 'privacy' },
      { href: '/cookies', label: 'cookies' },
    ],
  },
] as const;

/*
 * **44px is the size of a control, not of a word in a list.** A footer link is 18px of text, so
 * a 44px box -- with the list's 8px gap or without it -- pads it with 13px of nothing above and
 * below, and the space *between* two links ends up larger than the space between a heading and
 * the list it belongs to. The grouping inverts, and the column reads as a scatter of links rather
 * than three lists.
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
  const t = useTranslations('site.footer');
  const social = socialLinks();
  const { email, whatsapp } = salesContact();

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
            {t('tagline')}
          </Paragraph>
          <Paragraph size="sm" className="max-w-xs text-pretty text-inherit">
            {t('sellers')}
          </Paragraph>
          {LEGAL.entityDetails && (
            <Paragraph size="sm" className="max-w-xs text-pretty text-inherit">
              {LEGAL.entityDetails}
            </Paragraph>
          )}
        </div>
        {COLUMNS.map(({ title, links }) => (
          <nav key={title} aria-label={t(title)} className="flex flex-col gap-3 text-sm">
            <Heading level={2} className="text-sm font-semibold plain-heading">
              {t(title)}
            </Heading>
            <ul className={FOOTER_LIST}>
              {links.map(({ href, label }) => (
                <li key={href}>
                  <AppLink prefetchOnHover className={FOOTER_LINK} href={href}>
                    {t(label)}
                  </AppLink>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <nav aria-label={t('account')} className="flex flex-col gap-3 text-sm">
          <Heading level={2} className="text-sm font-semibold plain-heading">
            {t('account')}
          </Heading>
          <ul className={FOOTER_LIST}>
            <li>
              <Link className={FOOTER_LINK} href={dashboardUrl('/sign-in')}>
                {t('signIn')}
              </Link>
            </li>
            <li>
              <Link className={FOOTER_LINK} href={dashboardUrl()}>
                {t('startSelling')}
              </Link>
            </li>
          </ul>
          {/* A person to ask, for an organiser deciding (decision 584). WhatsApp only once a
              number is set; email always. */}
          <Heading level={2} className="pt-3 text-sm font-semibold plain-heading">
            {t('talkToUs')}
          </Heading>
          <ul className={FOOTER_LIST}>
            {whatsapp && (
              <li>
                <Link className={FOOTER_LINK} href={whatsapp} rel="noopener" target="_blank">
                  {t('whatsapp')}
                </Link>
              </li>
            )}
            <li>
              <Link className={FOOTER_LINK} href={`mailto:${email}`}>
                {t('email')}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      {social.length > 0 && (
        <nav
          aria-label={t('followUs')}
          className="mx-auto flex w-full max-w-site flex-wrap items-center gap-x-5 gap-y-2 border-t border-separator px-4 py-5 text-sm sm:px-8"
        >
          <span className="text-muted">{t('followUs')}</span>
          {social.map(({ network, name, url }) => (
            <Link
              key={network}
              className={FOOTER_LINK}
              href={url}
              rel="noopener me"
              target="_blank"
            >
              {name}
            </Link>
          ))}
        </nav>
      )}
    </footer>
  );
}
