import { CreditCard, Gear, House, Person, Persons, Ticket } from '@gravity-ui/icons';
import type { Route } from 'next';
import type { ComponentType, SVGProps } from 'react';

export type NavItem = {
  href: Route;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

/** The organiser navigation from docs/04-ux-design-system.md. */
export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Home', icon: House },
  { href: '/events', label: 'Events', icon: Ticket },
  { href: '/audience', label: 'Audience', icon: Persons },
  { href: '/finance', label: 'Finance', icon: CreditCard },
  { href: '/team', label: 'Team', icon: Person },
  { href: '/settings', label: 'Settings', icon: Gear },
];

export function isActive(href: string, pathname: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}
