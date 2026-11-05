import { EVENT_EDITOR_ROLES, listPromoCodesQuerySchema } from '@ticketpulse/contracts';
import type { Metadata } from 'next';

import { PromoCodesManager } from '../../../../../../components/promotions/promo-codes-manager';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';
import { readListParams } from '../../../../../../lib/list-params';
import {
  getPromoBatches,
  getPromoCodes,
  getTicketTypes,
} from '../../../../../../lib/server/session';
import { requireEvent } from '../../../../../../lib/server/event-route';

export const metadata: Metadata = { title: 'Promotions · TicketPulse' };

export default async function EventPromotionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/promotions');
  const eventId = event.id;

  const query = readListParams(listPromoCodesQuerySchema, await searchParams);
  const [codes, batches, tickets] = await Promise.all([
    getPromoCodes(organization.id, eventId, query),
    getPromoBatches(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
  ]);

  if (!codes) {
    return (
      <ForbiddenSection
        description="Discount codes for this event."
        emptyTitle="Your role can't see promo codes"
        title="Promotions"
      />
    );
  }

  return (
    <PromoCodesManager
      batches={batches}
      canEdit={EVENT_EDITOR_ROLES.includes(organization.role)}
      eventId={event.id}
      isFiltered={Boolean(query.q ?? query.state ?? query.batch)}
      organizationId={organization.id}
      page={codes}
      tickets={tickets.filter(({ status }) => status !== 'ARCHIVED')}
      timezone={event.timezone}
    />
  );
}
