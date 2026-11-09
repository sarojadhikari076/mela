import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';

import { PoolsManager } from '../../../../../../components/tickets/pools-manager';
import { readListParams } from '../../../../../../lib/list-params';
import { listPoolsQuerySchema, slicePools } from '../../../../../../lib/pool-list';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import { getPools } from '../../../../../../lib/server/session';

export const metadata: Metadata = { title: 'Capacity · Mela' };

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
