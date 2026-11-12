import { Ticket } from '@gravity-ui/icons';
import { Alert, Heading, Paragraph } from '@heroui/react';
import { roleCan } from '@mela/contracts';
import { formatEventWhen, formatMoney } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import type { Metadata, Route } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { EventAttentionPanel } from '../../../../../components/events/event-attention-panel';
import { EventChargesPanel } from '../../../../../components/events/event-charges-panel';
import { EventDetailsPanel } from '../../../../../components/events/event-details-panel';
import { EventOverviewKpis } from '../../../../../components/events/event-overview-kpis';
import { EventTicketsTable } from '../../../../../components/events/event-tickets-table';
import { PublishScheduleNotice } from '../../../../../components/events/publish-schedule-notice';
import { SetupChecklist } from '../../../../../components/events/setup-checklist';
import { RefundRunPanel } from '../../../../../components/orders/refund-run-panel';
import {
  capacityRows,
  comingUp,
  countSalesStates,
  describeCountdown,
  headlineCapacity,
  requestTime,
} from '../../../../../lib/event-summary';
import { describeRange, readSalesRange } from '../../../../../lib/sales-range';
import { requireEvent, type EventRouteProps } from '../../../../../lib/server/event-route';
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
import { SalesStateSummary } from '../../../../../shared/charts/sales-state-summary';
import { TicketSalesBars } from '../../../../../shared/charts/ticket-sales-bars';
import { Panel } from '../../../../../shared/panel';
import { TextLink } from '../../../../../shared/text-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('eventDetail');

  return { title: `${t('metaTitle')} · Mela` };
}

export type EventPageProps = EventRouteProps & {
  searchParams: Promise<{ days?: string | string[] }>;
};

export default async function EventPage({ params, searchParams }: EventPageProps) {
  const { eventSlug } = await params;
  const days = readSalesRange((await searchParams).days);
  const { organization, event } = await requireEvent(eventSlug, '');
  const eventId = event.id;

  const [categories, tickets, pools, attention, readiness, sales, trend] = await Promise.all([
    getCategories(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
    getPools(organization.id, eventId),
    getAttention(organization.id),
    getEventReadiness(organization.id, eventId),
    getEventSales(organization.id, eventId),
    getEventTrend(organization.id, eventId, days),
  ]);
  const now = requestTime();
  const summary = await getTranslations('eventSummary');
  const language = await getLocale();
  const timeZone = event.timezone;
  const base = `/events/${event.slug}`;
  const live = tickets.filter(({ status }) => status !== 'ARCHIVED');
  const rows = capacityRows(pools, live);
  const headline = headlineCapacity(rows, pools.length > 0, summary('allTickets'));
  const onSale = live.filter(({ salesState }) => salesState === 'ON_SALE').length;
  const countdown = describeCountdown(event, now, await getTranslations('countdown'));
  const milestones = comingUp(event, live, now, { t: summary, language });
  // A failed publish has its own notice above, with what to do about it.
  const alerts = attention.filter(
    ({ eventId: id, ticketTypeId }) => id === event.id && ticketTypeId !== null,
  );
  const canEdit = roleCan(organization.role, 'write', 'Event');
  const canRefund = roleCan(organization.role, 'refund', 'Order');
  const isEditable = event.status === 'DRAFT' || event.status === 'PUBLISHED';
  const soldByTicket = sales
    ? new Map(sales.byTicket.map(({ ticketTypeId, sold }) => [ticketTypeId, sold]))
    : null;
  const period = describeRange(days, await getTranslations('charts'));
  const t = await getTranslations('eventDetail');

  return (
    <div className="flex flex-col gap-6">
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
      {event.status === 'DRAFT' && canEdit && (
        <PublishScheduleNotice
          event={event}
          isReady={readiness.isReady}
          organizationId={organization.id}
          publishesAt={
            event.publishAt &&
            formatEventWhen(event.publishAt, { timeZone: event.timezone, language })
          }
        />
      )}
      {event.status === 'DRAFT' && canEdit && (
        <SetupChecklist event={event} readiness={readiness} />
      )}

      <EventOverviewKpis
        countdown={countdown}
        headline={headline}
        live={live}
        sales={sales}
        startsAt={event.startsAt}
        timeZone={timeZone}
        trend={trend}
        onSale={onSale}
      />

      {alerts.length > 0 && <EventAttentionPanel alerts={alerts} base={base} />}

      {live.length === 0 ? (
        <EmptyState
          action={<ButtonLink href={`${base}/tickets` as Route}>{t('addTickets')}</ButtonLink>}
          icon={Ticket}
          size="lg"
          title={t('noTickets')}
        >
          {t('noTicketsHint')}
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-6 xl:grid-cols-3">
            {trend && sales && (
              <SalesPanel
                className="h-full"
                description={t('salesOver', { gross: formatMoney(trend.totals.gross), period })}
                period={period}
                trend={trend}
              />
            )}
            <section
              aria-label={t('comingUp')}
              className={trend && sales ? 'min-w-0' : 'min-w-0 xl:col-span-3'}
            >
              <Panel className="h-full" title={t('comingUp')}>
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
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
            <section aria-label={t('capacity')} className="min-w-0">
              <Panel
                action={<ActionLink href={`${base}/capacity` as Route}>{t('manage')}</ActionLink>}
                className="h-full"
                title={t('capacity')}
              >
                <CapacityBars rows={rows} />
              </Panel>
            </section>
            {sales && sales.byTicket.length > 0 && (
              <section aria-label={t('topSellers')} className="min-w-0">
                <Panel className="h-full" description={t('byRevenue')} title={t('topSellers')}>
                  <TicketSalesBars tickets={sales.byTicket} />
                </Panel>
              </section>
            )}
            <section aria-label={t('lineUp')} className="min-w-0">
              <Panel className="h-full" title={t('lineUp')}>
                <SalesStateSummary counts={countSalesStates(live)} />
              </Panel>
            </section>
          </div>
        </>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {live.length > 0 && (
            <section aria-label={t('ticketsByCategory')} className="flex flex-col gap-3">
              <Heading level={2} className="text-base font-semibold">
                {t('tickets')}
              </Heading>
              <EventTicketsTable
                categories={categories}
                soldByTicket={soldByTicket}
                tickets={live}
              />
              <Paragraph size="sm" className="text-muted">
                {t.rich('leftToSellNote', {
                  link: (words) => <TextLink href={`${base}/capacity` as Route}>{words}</TextLink>,
                })}
              </Paragraph>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-6">
          {/* Money first: what the event costs the organiser beside what it earns them. */}
          <EventChargesPanel
            channels={event.ticketChannels}
            charges={sales?.charges ?? []}
            currency={event.currency}
            settingsHref={`${base}/settings?tab=rules`}
          />
          <EventDetailsPanel
            base={base}
            canEdit={canEdit}
            event={event}
            isEditable={isEditable}
            timeZone={timeZone}
            webUrl={process.env.WEB_URL ?? ''}
          />
        </div>
      </div>
    </div>
  );
}
