import {
  BookOpen,
  Calendar,
  CreditCard,
  Eye,
  Flag,
  Gear,
  House,
  Layers,
  LayoutCells,
  LayoutCellsLarge,
  LayoutHeaderCellsLarge,
  ListUl,
  Percent,
  PersonPlus,
  Persons,
  QrCode,
  ShoppingCart,
  Receipt,
  Sliders,
  Ticket,
  Wallet,
} from '@gravity-ui/icons';
import {
  includesLine,
  type Feature,
  type FeatureMap,
  type OrganizationOffers,
  type ProductLine,
} from '@mela/contracts';
import type { Route } from 'next';
import type { ComponentType, SVGProps } from 'react';

import type en from '../../messages/en/core.json';

/**
 * Read on the server too, so a collapsed sidebar doesn't jump open on every reload. It lives here
 * because a server component importing it from a client module gets a proxy, not this string.
 */
export const SIDEBAR_COOKIE = 'sidebar_state';

/** The event the sidebar keeps open, so its pages stay in reach from anywhere (decision 890). */
export const SIDEBAR_EVENT_COOKIE = 'sidebar_event';

export type NavIcon = ComponentType<SVGProps<SVGSVGElement>>;

/** A page's name, as a key of the `nav` messages, so the sidebar says it in the account's language. */
export type NavWord = keyof (typeof en)['nav'];

export type NavItem = {
  href: Route;
  label: NavWord;
  icon: NavIcon;
  /** Only owners, admins and event managers see this. */
  needsEventEditor?: boolean;
  /** Stays unmarked on the pages underneath, which have navigation of their own. */
  isExact?: boolean;
  /** Other addresses that mark this one current, such as Payouts under Finance. */
  also?: readonly string[];
  /** Hidden while Mela has this switched off for the organisation (decision 498). */
  feature?: Feature;
  /** Shown only to an organisation that offers this product line (decision 670). */
  line?: ProductLine;
};

export type NavGroup = {
  label: NavWord;
  items: NavItem[];
  /** Named only where an organisation offers both lines, so the two lists can be told apart. */
  isLabelled?: boolean;
};

/**
 * The workspace navigation: the organisation's own pages. One event's pages follow them under the
 * event select (decision 890). Everything a ticket sale makes is marked `tickets`, so a venue that
 * sells none never sees an empty Orders or Finance page.
 */
export const NAV_GROUPS: NavGroup[] = [
  { label: 'workspace', items: [{ href: '/', label: 'home', icon: House }] },
  {
    label: 'events',
    items: [
      { href: '/events', label: 'events', icon: Calendar, line: 'tickets' },
      { href: '/orders', label: 'orders', icon: Receipt, line: 'tickets' },
      { href: '/audience', label: 'audience', icon: Persons, line: 'tickets' },
      {
        href: '/finance',
        label: 'finance',
        icon: CreditCard,
        line: 'tickets',
        also: ['/payouts'],
      },
      { href: '/issues', label: 'issues', icon: Flag, line: 'tickets' },
    ],
  },
  {
    label: 'venue',
    items: [
      { href: '/venue/calendar', label: 'calendar', icon: LayoutCellsLarge, line: 'venue' },
      { href: '/venue/bookings', label: 'bookings', icon: ListUl, line: 'venue' },
      { href: '/venue/functions', label: 'functions', icon: Layers, line: 'venue' },
      { href: '/venue/money', label: 'venueMoney', icon: BookOpen, line: 'venue' },
      { href: '/venue', label: 'hallsAndPrices', icon: LayoutCells, line: 'venue', isExact: true },
    ],
  },
  // Team and Activity are pages of Settings (decision 841), so the organisation has one link.
  { label: 'organisation', items: [{ href: '/settings', label: 'settings', icon: Gear }] },
];

/**
 * The menus an organisation sees (decision 670): a product line's pages only where it offers that
 * line, and no group left with nothing under it. The routes themselves stay as they were, so a
 * ticketing page reached by its address still works.
 */
export function navGroupsFor(offers: OrganizationOffers): NavGroup[] {
  return NAV_GROUPS.map(({ label, items }) => ({
    label,
    items: items.filter(({ line }) => line === undefined || includesLine(offers, line)),
    isLabelled: offers === 'BOTH' && (label === 'events' || label === 'venue'),
  })).filter(({ items }) => items.length > 0);
}

/** Finance's own tabs: the money pages that used to be a sidebar link each (decision 742). */
export function financeTabs(hasEntertainmentTax: boolean): NavItem[] {
  return [
    { href: '/finance', label: 'overview', icon: CreditCard, isExact: true },
    { href: '/payouts', label: 'payouts', icon: Wallet },
    ...(hasEntertainmentTax
      ? [
          {
            href: '/finance/entertainment-tax' as Route,
            label: 'entertainmentTax' as const,
            icon: Receipt,
          },
        ]
      : []),
  ];
}

/** Each part of an address the crumbs name, by the page's name in `nav`. */
export const CRUMB_LABELS: Partial<Record<string, NavWord>> = {
  events: 'events',
  new: 'newEvent',
  tickets: 'tickets',
  options: 'options',
  capacity: 'capacity',
  orders: 'orders',
  attendees: 'attendees',
  guests: 'guestList',
  issues: 'issues',
  door: 'door',
  'box-office': 'boxOffice',
  promotions: 'promotions',
  preview: 'preview',
  audience: 'audience',
  'audit-log': 'auditLog',
  finance: 'finance',
  'entertainment-tax': 'entertainmentTax',
  payouts: 'payouts',
  team: 'team',
  settings: 'settings',
  // Settings' own pages (decision 841).
  branding: 'branding',
  profile: 'publicProfile',
  payments: 'payments',
  tax: 'tax',
  plan: 'plan',
  activity: 'activity',
  account: 'account',
  security: 'security',
  // The person's own pages under Account (decisions 845, 846 and 848).
  preferences: 'preferences',
  notifications: 'notificationSettings',
  organisations: 'organisations',
  venue: 'hallsAndPrices',
  calendar: 'calendar',
  bookings: 'bookings',
  functions: 'functions',
  money: 'venueMoney',
};

/**
 * One section of an event in the sidebar, and the pages under it, which its pages show as a row
 * of tabs when there are two or more (decision 890).
 */
export type EventNavGroup = { label: NavWord; href: Route; icon: NavIcon; pages: NavItem[] };

type EventNavArgs = { slug: string; canEdit: boolean; features?: FeatureMap | null };

function isShown(
  { needsEventEditor, feature }: NavItem,
  canEdit: boolean,
  features: FeatureMap | null,
) {
  return (
    (canEdit || !needsEventEditor) &&
    (feature === undefined || features === null || features[feature])
  );
}

/**
 * An event's pages as six sections, each the sidebar's link (decision 890). Every route is the
 * one it always was.
 */
export function eventNavGroups({ slug, canEdit, features = null }: EventNavArgs): EventNavGroup[] {
  const base = `/events/${slug}`;
  const page = (path: string) => `${base}${path}` as Route;
  const groups: { label: NavWord; icon: NavIcon; pages: NavItem[] }[] = [
    {
      label: 'overview',
      icon: LayoutHeaderCellsLarge,
      pages: [{ href: page(''), label: 'overview', icon: LayoutHeaderCellsLarge, isExact: true }],
    },
    {
      label: 'tickets',
      icon: Ticket,
      pages: [
        { href: page('/tickets'), label: 'board', icon: Ticket },
        { href: page('/options'), label: 'options', icon: Sliders },
        { href: page('/capacity'), label: 'capacity', icon: Layers },
        { href: page('/promotions'), label: 'promotions', icon: Percent },
      ],
    },
    {
      label: 'orders',
      icon: Receipt,
      pages: [{ href: page('/orders'), label: 'orders', icon: Receipt }],
    },
    {
      label: 'people',
      icon: Persons,
      pages: [
        { href: page('/attendees'), label: 'attendees', icon: Persons },
        { href: page('/guests'), label: 'guestList', icon: PersonPlus, feature: 'guestLists' },
      ],
    },
    {
      label: 'eventDay',
      icon: QrCode,
      pages: [
        { href: page('/door'), label: 'door', icon: QrCode },
        { href: page('/box-office'), label: 'boxOffice', icon: ShoppingCart, feature: 'boxOffice' },
        { href: page('/issues'), label: 'issues', icon: Flag },
      ],
    },
    {
      label: 'settings',
      icon: Gear,
      pages: [{ href: page('/settings'), label: 'settings', icon: Gear, needsEventEditor: true }],
    },
  ];

  return groups.flatMap(({ label, icon, pages }) => {
    const shown = pages.filter((item) => isShown(item, canEdit, features));
    const [first] = shown;

    return first ? [{ label, href: first.href, icon, pages: shown }] : [];
  });
}

/**
 * The section of an event this address is in, if any. The overview matches only itself, so
 * Preview, which belongs to no section, marks none.
 */
export function currentEventGroup(
  groups: readonly EventNavGroup[],
  pathname: string,
): EventNavGroup | undefined {
  const page = currentHref(
    groups.flatMap(({ pages }) =>
      pages.filter((item) => isItemActive(item, pathname)).map(({ href }) => href),
    ),
    pathname,
  );

  return groups.find(({ pages }) => pages.some(({ href }) => href === page));
}

/** Every page of an event in one list, for the command palette and the crumbs. */
export function eventNavItems(args: EventNavArgs): NavItem[] {
  const preview: NavItem = {
    href: `/events/${args.slug}/preview` as Route,
    label: 'preview',
    icon: Eye,
  };

  return [...eventNavGroups(args).flatMap(({ pages }) => pages), preview];
}

/** The address among these that this page is under: the longest one that matches wins. */
export function currentHref(hrefs: readonly string[], pathname: string): string | undefined {
  return hrefs.reduce<string | undefined>((best, href) => {
    const matches = pathname === href || pathname.startsWith(`${href}/`);

    return matches && (!best || href.length > best.length) ? href : best;
  }, undefined);
}

const EVENT_PATH = /^\/events\/([\da-z]+(?:-[\da-z]+)*)(\/.*)?$/;
/** The dashboard's own pages under /events, which the API never gives as an event's address. */
const EVENT_PAGES = new Set(['new']);

/** Which event this address is inside, by its web address, and which of its pages. */
export function eventFromPath(pathname: string): { slug: string; rest: string } | null {
  const match = EVENT_PATH.exec(pathname);
  const slug = match?.[1];

  return slug && !EVENT_PAGES.has(slug) ? { slug, rest: match[2] ?? '' } : null;
}

type EventHrefArgs = { slug: string };

/** Where an event's page is in the dashboard. `page` is the part after it, such as `/orders`. */
export function eventHref(event: EventHrefArgs, page = ''): Route {
  return `/events/${event.slug}${page}` as Route;
}

export function isActive(href: string, pathname: string, isExact = false): boolean {
  return href === '/' || isExact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

/** Whether a sidebar link is the page's own, counting the other addresses it stands for. */
export function isItemActive({ href, isExact, also = [] }: NavItem, pathname: string): boolean {
  return [href, ...also].some((candidate) => isActive(candidate, pathname, isExact));
}

/**
 * The same, in the sidebar, where one event's own pages are links of their own: inside an event,
 * its section is the page's link, and Events is not marked as well (decision 890). The bottom
 * bar, which has no event's links, keeps Events marked.
 */
export function isWorkspaceItemActive(item: NavItem, pathname: string): boolean {
  return item.href === '/events' && eventFromPath(pathname) !== null
    ? false
    : isItemActive(item, pathname);
}
