import type { Route } from 'next';
import { getTranslations } from 'next-intl/server';

import { CRUMB_LABELS, eventFromPath } from '../../lib/navigation';
import { getActiveMembership, getEvent } from '../../lib/server/session';

import { PageBreadcrumbs } from './page-breadcrumbs';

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

      const word = CRUMB_LABELS[segment];

      return {
        label: event?.name ?? (word ? t(word) : segment),
        href: isLast ? undefined : (`/${segments.slice(0, index + 1).join('/')}` as Route),
      };
    }),
  );

  return <PageBreadcrumbs items={items} />;
}
