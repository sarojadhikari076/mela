import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PoolsManager } from '../../../../../../components/tickets/pools-manager';
import { readListParams } from '../../../../../../lib/list-params';
import { listPoolsQuerySchema, slicePools } from '../../../../../../lib/pool-list';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import { getPools } from '../../../../../../lib/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('capacity');

  return { title: `${t('metaTitle')} · Mela` };
}

export default async function EventCapacityPage({ params, searchParams }: EventListRouteProps) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/capacity');

  const query = readListParams(listPoolsQuerySchema, await searchParams);
  const pools = await getPools(organization.id, event.id);

  return (
    <PoolsManager
      organizationId={organization.id}
      eventId={event.id}
      // `slicePools` says why the cut is here and not in the API.
      page={slicePools(pools, query)}
      isFiltered={Boolean(query.q ?? query.state)}
      canEdit={roleCan(organization.role, 'write', 'Event')}
    />
  );
}
