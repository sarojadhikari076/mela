import { EVENT_EDITOR_ROLES, listPromoCodesQuerySchema } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PromoCodesManager } from '../../../../../../components/promotions/promo-codes-manager';
import { ForbiddenSection } from '../../../../../../components/shell/empty-section';
import { readListParams } from '../../../../../../lib/list-params';
import {
  getActiveMembership,
  getEvent,
  getPromoBatches,
  getPromoCodes,
  getTicketTypes,
} from '../../../../../../lib/session';

export const metadata: Metadata = { title: 'Promotions · TicketPulse' };

export default async function EventPromotionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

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
