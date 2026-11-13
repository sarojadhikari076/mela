import {
  Calendar,
  ClockArrowRotateLeft,
  CreditCard,
  Eye,
  Flag,
  Gear,
  House,
  Layers,
  LayoutHeaderCellsLarge,
  Percent,
  Person,
  PersonPlus,
  Persons,
  QrCode,
  ShoppingCart,
  Receipt,
  Sliders,
  Ticket,
  Wallet,
} from '@gravity-ui/icons';
import type { Feature, FeatureMap } from '@mela/contracts';
import type { Route } from 'next';
import type { ComponentType, SVGProps } from 'react';

import type en from '../../messages/en/core.json';

/**
 * Read on the server too, so a collapsed sidebar doesn't jump open on every reload. It lives here
 * because a server component importing it from a client module gets a proxy, not this string.
 */
export const SIDEBAR_COOKIE = 'sidebar_state';

/** The event the sidebar keeps open, so its pages stay in reach from anywhere. */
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
  /** Hidden while Mela has this switched off for the organisation (decision 498). */
  feature?: Feature;
};

export type NavGroup = { label: NavWord; items: NavItem[] };

/** The organiser navigation from docs/04-ux-design-system.md. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'workspace',
    items: [
      { href: '/', label: 'home', icon: House },
      { href: '/events', label: 'events', icon: Calendar, isExact: true },
      { href: '/orders', label: 'orders', icon: Receipt },
      { href: '/issues', label: 'issues', icon: Flag },
      { href: '/audience', label: 'audience', icon: Persons },
      { href: '/finance', label: 'finance', icon: CreditCard },
      { href: '/payouts', label: 'payouts', icon: Wallet },
    ],
  },
  {
    label: 'organisation',
    items: [
      { href: '/team', label: 'team', icon: Person },
      { href: '/audit-log', label: 'auditLog', icon: ClockArrowRotateLeft },
      { href: '/settings', label: 'settings', icon: Gear },
    ],
  },
];

/** Flat, for the command palette. */
export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap(({ items }) => items);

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
  payouts: 'payouts',
  team: 'team',
  settings: 'settings',
  account: 'account',
  security: 'security',
};

export function eventNavItems(
  eventSlug: string,
  canEditEvents: boolean,
  features: FeatureMap | null = null,
): NavItem[] {
  const base = `/events/${eventSlug}`;
  const items: NavItem[] = [
    { href: base as Route, label: 'overview', icon: LayoutHeaderCellsLarge },
    { href: `${base}/tickets` as Route, label: 'tickets', icon: Ticket },
    { href: `${base}/options` as Route, label: 'options', icon: Sliders },
    { href: `${base}/capacity` as Route, label: 'capacity', icon: Layers },
    { href: `${base}/orders` as Route, label: 'orders', icon: Receipt },
    { href: `${base}/attendees` as Route, label: 'attendees', icon: Persons },
    {
      href: `${base}/guests` as Route,
      label: 'guestList',
      icon: PersonPlus,
      feature: 'guestLists',
    },
    { href: `${base}/promotions` as Route, label: 'promotions', icon: Percent },
    { href: `${base}/door` as Route, label: 'door', icon: QrCode },
    {
      href: `${base}/box-office` as Route,
      label: 'boxOffice',
      icon: ShoppingCart,
      feature: 'boxOffice',
    },
    { href: `${base}/issues` as Route, label: 'issues', icon: Flag },
    { href: `${base}/preview` as Route, label: 'preview', icon: Eye },
    { href: `${base}/settings` as Route, label: 'settings', icon: Gear, needsEventEditor: true },
  ];

  return items.filter(
    ({ needsEventEditor, feature }) =>
      (canEditEvents || !needsEventEditor) &&
      (feature === undefined || features === null || features[feature]),
  );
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
