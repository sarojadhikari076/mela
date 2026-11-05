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
  Receipt,
  Sliders,
  Ticket,
} from '@gravity-ui/icons';
import type { Route } from 'next';
import type { ComponentType, SVGProps } from 'react';

/**
 * Read on the server too, so a collapsed sidebar doesn't jump open on every reload. It lives here
 * because a server component importing it from a client module gets a proxy, not this string.
 */
export const SIDEBAR_COOKIE = 'sidebar_state';

/** The event the sidebar keeps open, so its pages stay in reach from anywhere. */
export const SIDEBAR_EVENT_COOKIE = 'sidebar_event';

export type NavIcon = ComponentType<SVGProps<SVGSVGElement>>;

export type NavItem = {
  href: Route;
  label: string;
  icon: NavIcon;
  /** Only owners, admins and event managers see this. */
  needsEventEditor?: boolean;
  /** Stays unmarked on the pages underneath, which have navigation of their own. */
  isExact?: boolean;
};

export type NavGroup = { label: string; items: NavItem[] };

/** The organiser navigation from docs/04-ux-design-system.md. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { href: '/', label: 'Home', icon: House },
      { href: '/events', label: 'Events', icon: Calendar, isExact: true },
      { href: '/orders', label: 'Orders', icon: Receipt },
      { href: '/issues', label: 'Issues', icon: Flag },
      { href: '/audience', label: 'Audience', icon: Persons },
      { href: '/finance', label: 'Finance', icon: CreditCard },
    ],
  },
  {
    label: 'Organisation',
    items: [
      { href: '/team', label: 'Team', icon: Person },
      { href: '/audit-log', label: 'Audit log', icon: ClockArrowRotateLeft },
      { href: '/settings', label: 'Settings', icon: Gear },
    ],
  },
];

/** Flat, for the command palette. */
export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap(({ items }) => items);

export function eventNavItems(eventSlug: string, canEditEvents: boolean): NavItem[] {
  const base = `/events/${eventSlug}`;
  const items: NavItem[] = [
    { href: base as Route, label: 'Overview', icon: LayoutHeaderCellsLarge },
    { href: `${base}/tickets` as Route, label: 'Tickets', icon: Ticket },
    { href: `${base}/options` as Route, label: 'Options', icon: Sliders },
    { href: `${base}/capacity` as Route, label: 'Capacity', icon: Layers },
    { href: `${base}/orders` as Route, label: 'Orders', icon: Receipt },
    { href: `${base}/attendees` as Route, label: 'Attendees', icon: Persons },
    { href: `${base}/guests` as Route, label: 'Guest list', icon: PersonPlus },
    { href: `${base}/promotions` as Route, label: 'Promotions', icon: Percent },
    { href: `${base}/door` as Route, label: 'Door', icon: QrCode },
    { href: `${base}/issues` as Route, label: 'Issues', icon: Flag },
    { href: `${base}/preview` as Route, label: 'Preview', icon: Eye },
    { href: `${base}/settings` as Route, label: 'Settings', icon: Gear, needsEventEditor: true },
  ];

  return items.filter(({ needsEventEditor }) => canEditEvents || !needsEventEditor);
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
