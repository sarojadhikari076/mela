import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PromoCodesManager } from '../../../../../../components/promotions/promo-codes-manager';
import { EmptySection } from '../../../../../../components/shell/empty-section';
import {
  getActiveMembership,
  getEvent,
  getPromoCodes,
  getTicketTypes,
} from '../../../../../../lib/session';

export const metadata: Metadata = { title: 'Promotions · TicketPulse' };

export default async function EventPromotionsPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

  const [codes, tickets] = await Promise.all([
    getPromoCodes(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
  ]);

  if (!codes) {
    return (
      <EmptySection
        title="Promotions"
        description="Discount codes for this event."
        emptyTitle="Your role can't see promo codes"
        emptyHint="Ask your organisation's owner if you need access."
      />
    );
  }

  return (
    <PromoCodesManager
      canEdit={EVENT_EDITOR_ROLES.includes(organization.role)}
      codes={codes}
      eventId={event.id}
      organizationId={organization.id}
      tickets={tickets.filter(({ status }) => status !== 'ARCHIVED')}
      timezone={event.timezone}
    />
  );
}
