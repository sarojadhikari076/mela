import type { Route } from 'next';
import { getTranslations } from 'next-intl/server';

import { eventFromPath, type NavWord } from '../../lib/navigation';
import { getActiveMembership, getEvent } from '../../lib/server/session';

import { PageBreadcrumbs } from './page-breadcrumbs';

/** Each part of an address the crumbs name, by the page's name in `nav`. */
const LABELS: Partial<Record<string, NavWord>> = {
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
  promotions: 'promotions',
  preview: 'preview',
  audience: 'audience',
  'audit-log': 'auditLog',
  finance: 'finance',
  team: 'team',
  settings: 'settings',
};

export type RouteCrumbsProps = { segments: string[] };

/**
 * The URL says where you are, and only an event needs a lookup. The `@crumbs` slot names each
 * section rather than using one catch-all at its root, which would claim every URL in the app,
 * sign-in included, and turn them into 404s.
 */
export async function RouteCrumbs({ segments }: RouteCrumbsProps) {
  const organization = await getActiveMembership();
  const t = await getTranslations('nav');

  const items = await Promise.all(
    segments.map(async (segment, index) => {
      const isEvent =
        index === 1 && segments[0] === 'events' && eventFromPath(`/events/${segment}`) !== null;
      const event = isEvent && organization ? await getEvent(organization.id, segment) : null;
      const isLast = index === segments.length - 1;

      const word = LABELS[segment];

      return {
        label: event?.name ?? (word ? t(word) : segment),
        href: isLast ? undefined : (`/${segments.slice(0, index + 1).join('/')}` as Route),
      };
    }),
  );

  return <PageBreadcrumbs items={items} />;
}
