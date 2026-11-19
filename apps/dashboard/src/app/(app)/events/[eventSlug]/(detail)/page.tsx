import { Ticket } from '@gravity-ui/icons';
import { Alert } from '@heroui/react';
import { roleCan, sellsOnlineIn } from '@mela/contracts';
import { eventWhen, formatMoney } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import type { Metadata, Route } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { EventAttentionPanel } from '../../../../../components/events/event-attention-panel';
import { EventHeader } from '../../../../../components/events/event-header';
import { EventOverviewKpis } from '../../../../../components/events/event-overview-kpis';
import { EventTicketsTable } from '../../../../../components/events/event-tickets-table';
import { PublishScheduleNotice } from '../../../../../components/events/publish-schedule-notice';
import { SetupChecklist } from '../../../../../components/events/setup-checklist';
import { RefundRunPanel } from '../../../../../components/orders/refund-run-panel';
import { FirstTicketSheet } from '../../../../../components/tickets/first-ticket-sheet';
import {
  capacityRows,
  comingUp,
  describeCountdown,
  headlineCapacity,
  requestTime,
} from '../../../../../lib/event-summary';
import { describeRange, readSalesRange } from '../../../../../lib/sales-range';
import {
  getEventSubject,
  requireEvent,
  type EventRouteProps,
} from '../../../../../lib/server/event-route';
import { getReadiness } from '../../../../../lib/server/readiness';
import { getEventSales, getEventTrend } from '../../../../../lib/server/sales';
import {
  getAttention,
  getCategories,
  getEventReadiness,
  getPools,
  getTicketTypes,
} from '../../../../../lib/server/session';
import { ActionLink } from '../../../../../shared/action-link';
import { ButtonLink } from '../../../../../shared/button-link';
import { CapacityBars } from '../../../../../shared/charts/capacity-bars';
import { SalesPanel } from '../../../../../shared/charts/sales-panel';
import { TicketSalesBars } from '../../../../../shared/charts/ticket-sales-bars';
import { Panel } from '../../../../../shared/panel';
import { OverviewTemplate } from '../../../../../shared/templates/overview-template';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('eventDetail');

  return { title: `${t('metaTitle')} · Mela` };
}

export type EventPageProps = EventRouteProps & {
  searchParams: Promise<{ days?: string | string[]; new?: string | string[] }>;
};

/**
 * An event's overview shows the state it is in (decision 746): a draft is what is left to publish
 * and its tickets, with no figures of zero; once on sale, the figures, what needs attention, the
 * sales and what comes next.
 */
export default async function EventPage({ params, searchParams }: EventPageProps) {
  const { eventSlug } = await params;
  const query = await searchParams;
  const days = readSalesRange(query.days);
  const { organization, event } = await requireEvent(eventSlug, '');
  const eventId = event.id;
  const isDraft = event.status === 'DRAFT';

  const [categories, tickets, pools, attention, readiness, sales, trend] = await Promise.all([
    getCategories(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
    getPools(organization.id, eventId),
    getAttention(organization.id),
    getEventReadiness(organization.id, eventId),
    isDraft ? null : getEventSales(organization.id, eventId),
    isDraft ? null : getEventTrend(organization.id, eventId, days),
  ]);
  const t = await getTranslations('eventDetail');
  const language = await getLocale();
  const base = `/events/${event.slug}`;
  const live = tickets.filter(({ status }) => status !== 'ARCHIVED');
  const canEdit = roleCan(organization.role, 'write', 'Event');
  // Only the overview has the event's header (decision 890).
  const header = <EventHeader subject={await getEventSubject(organization, event)} />;
  const ticketsHref = `${base}/tickets` as Route;
  const noTickets = (
    <EmptyState
      action={canEdit && <ButtonLink href={ticketsHref}>{t('addTickets')}</ButtonLink>}
      icon={Ticket}
      size="lg"
      title={t('noTickets')}
    />
  );

  if (isDraft) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        {/* Straight after the create step, while the event has nothing to sell (2.4). */}
        {query.new === '1' && canEdit && tickets.length === 0 && (
          <FirstTicketSheet
            categories={categories}
            event={event}
            organizationId={organization.id}
            sellsOnline={sellsOnlineIn(event.currency, organization.features)}
          />
        )}
        {canEdit && (
          <PublishScheduleNotice
            event={event}
            isReady={readiness.isReady}
            organizationId={organization.id}
            publishesAt={
              event.publishAt &&
              eventWhen(event.publishAt, { timeZone: event.timezone, language }).text
            }
          />
        )}
        {canEdit && (
          <SetupChecklist
            event={event}
            organizationSteps={(await getReadiness(organization.id).catch(() => null))?.steps ?? []}
            readiness={readiness}
          />
        )}
        {live.length === 0 ? (
          noTickets
        ) : (
          <Panel
            action={<ActionLink href={ticketsHref}>{t('manage')}</ActionLink>}
            aria-label={t('ticketsByCategory')}
            title={t('tickets')}
          >
            <EventTicketsTable categories={categories} soldByTicket={null} tickets={live} />
          </Panel>
        )}
      </div>
    );
  }

  const now = requestTime();
  const summary = await getTranslations('eventSummary');
  const rows = capacityRows(pools, live);
  const canRefund = roleCan(organization.role, 'refund', 'Order');
  const period = describeRange(days, await getTranslations('charts'));
  // A failed publish has its own notice on the draft, with what to do about it.
  const alerts = attention.filter(
    ({ eventId: id, ticketTypeId }) => id === event.id && ticketTypeId !== null,
  );
  const milestones = comingUp(event, live, now, { t: summary, language });
  // The start alone is what the countdown figure already says, so the panel waits for more.
  const hasMilestones = milestones.some(({ id }) => id !== 'event-start');

  return (
    <OverviewTemplate
      aside={
        hasMilestones && (
          <Panel aria-label={t('comingUp')} title={t('comingUp')}>
            <ol className="flex flex-col gap-3">
              {milestones.map(({ id, at, title, detail }) => (
                <li key={id} className="flex flex-col">
                  <span className="truncate text-sm font-medium">{title}</span>
                  <span className="text-xs text-muted">
                    {detail} · {at}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        )
      }
      header={
        <>
          {header}
          {event.status === 'CANCELLED' && (
            <Alert status="danger">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>{t('cancelledTitle')}</Alert.Title>
                <Alert.Description>
                  {canRefund ? t('cancelledBody') : t('cancelledBodyAsk')}
                </Alert.Description>
              </Alert.Content>
            </Alert>
          )}
          {event.status === 'CANCELLED' && canRefund && (
            <RefundRunPanel
              eventId={event.id}
              eventName={event.name}
              eventSlug={event.slug}
              organizationId={organization.id}
            />
          )}
          {event.status === 'ARCHIVED' && (
            <Alert>
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>{t('archivedTitle')}</Alert.Title>
                <Alert.Description>{t('archivedBody')}</Alert.Description>
              </Alert.Content>
            </Alert>
          )}
        </>
      }
      kpis={
        <EventOverviewKpis
          countdown={describeCountdown(event, now, await getTranslations('countdown'))}
          headline={headlineCapacity(rows, pools.length > 0, summary('allTickets'))}
          live={live}
          sales={sales}
          startsAt={event.startsAt}
          timeZone={event.timezone}
          trend={trend}
          onSale={live.filter(({ salesState }) => salesState === 'ON_SALE').length}
        />
      }
      main={
        live.length === 0
          ? noTickets
          : trend &&
            sales && (
              <SalesPanel
                description={t('salesOver', { gross: formatMoney(trend.totals.gross), period })}
                period={period}
                trend={trend}
              />
            )
      }
      {...(alerts.length > 0 && { attention: <EventAttentionPanel alerts={alerts} base={base} /> })}
    >
      {live.length > 0 && (
        <div className="grid items-start gap-6 @expanded/page:grid-cols-2">
          <Panel
            action={<ActionLink href={`${base}/capacity` as Route}>{t('manage')}</ActionLink>}
            aria-label={t('capacity')}
            description={t('sharedPoolsNote')}
            title={t('capacity')}
          >
            <CapacityBars rows={rows} />
          </Panel>
          {sales && sales.byTicket.length > 0 && (
            <Panel
              action={<ActionLink href={ticketsHref}>{t('allTickets')}</ActionLink>}
              aria-label={t('topSellers')}
              description={t('byRevenue')}
              title={t('topSellers')}
            >
              <TicketSalesBars tickets={sales.byTicket} />
            </Panel>
          )}
        </div>
      )}
    </OverviewTemplate>
  );
}
