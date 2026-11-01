import {
  ClockArrowRotateLeft,
  CreditCard,
  Eye,
  Gear,
  House,
  Layers,
  LayoutHeaderCellsLarge,
  Percent,
  Receipt,
  Person,
  Persons,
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

export type NavIcon = ComponentType<SVGProps<SVGSVGElement>>;

export type NavItem = {
  href: Route;
  label: string;
  icon: NavIcon;
  /** Only owners, admins and event managers see this. */
  needsEventEditor?: boolean;
};

export type NavEntry = NavItem & { children?: NavItem[] };

export type NavGroup = { label: string; items: NavEntry[] };

/** The organiser navigation from docs/04-ux-design-system.md. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { href: '/', label: 'Home', icon: House },
      {
        href: '/events',
        label: 'Events',
        icon: Ticket,
        children: [
          { href: '/events', label: 'All events', icon: Ticket },
          { href: '/events/new', label: 'Create event', icon: Ticket, needsEventEditor: true },
        ],
      },
      { href: '/orders', label: 'Orders', icon: Receipt },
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

/** Flat, for the command palette. Parents with children are reached through them. */
export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap(({ items }) =>
  items.flatMap((item) => item.children ?? [item]),
);

export function eventNavItems(eventId: string): NavItem[] {
  const base = `/events/${eventId}`;

  return [
    { href: base as Route, label: 'Overview', icon: LayoutHeaderCellsLarge },
    { href: `${base}/tickets` as Route, label: 'Tickets', icon: Ticket },
    { href: `${base}/options` as Route, label: 'Options', icon: Sliders },
    { href: `${base}/capacity` as Route, label: 'Capacity', icon: Layers },
    { href: `${base}/orders` as Route, label: 'Orders', icon: Receipt },
    { href: `${base}/promotions` as Route, label: 'Promotions', icon: Percent },
    { href: `${base}/preview` as Route, label: 'Preview', icon: Eye },
  ];
}

export function isActive(href: string, pathname: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}
