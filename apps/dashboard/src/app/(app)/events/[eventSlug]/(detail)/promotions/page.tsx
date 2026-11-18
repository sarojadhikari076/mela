import { listPromoCodesQuerySchema, roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PromoCodesManager } from '../../../../../../components/promotions/promo-codes-manager';
import { readListParams } from '../../../../../../lib/list-params';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import {
  getPromoBatches,
  getPromoCodes,
  getTicketTypes,
} from '../../../../../../lib/server/session';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';
import { PageHeader } from '../../../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('promotions');

  return { title: `${t('metaTitle')} · Mela` };
}

export default async function EventPromotionsPage({ params, searchParams }: EventListRouteProps) {
  const t = await getTranslations('promotions');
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
        level={2}
        description={t('forbiddenDescription')}
        emptyTitle={t('forbiddenTitle')}
        title={t('title')}
      />
    );
  }

  return (
    <PromoCodesManager
      header={<PageHeader level={2} title={t('title')} />}
      batches={batches}
      canEdit={roleCan(organization.role, 'write', 'Event')}
      eventId={event.id}
      currency={event.currency}
      isFiltered={Boolean(query.q ?? query.state ?? query.batch)}
      organizationId={organization.id}
      page={codes}
      tickets={tickets.filter(({ status }) => status !== 'ARCHIVED')}
      timezone={event.timezone}
    />
  );
}
