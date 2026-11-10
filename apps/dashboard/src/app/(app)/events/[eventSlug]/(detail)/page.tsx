import { ChartAreaStacked, Ticket } from '@gravity-ui/icons';
import { Alert, Heading, Paragraph } from '@heroui/react';
import { roleCan } from '@mela/contracts';
import { formatDateTime, formatMoney } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import type { Metadata, Route } from 'next';

import { EventAttentionPanel } from '../../../../../components/events/event-attention-panel';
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
import { RangeTabs } from '../../../../../shared/charts/range-tabs';
import { SalesChart } from '../../../../../shared/charts/sales-chart';
import { SalesStateSummary } from '../../../../../shared/charts/sales-state-summary';
import { TicketSalesBars } from '../../../../../shared/charts/ticket-sales-bars';
import { ListScope } from '../../../../../shared/data/list-scope';
import { Panel } from '../../../../../shared/panel';
import { TextLink } from '../../../../../shared/text-link';

export const metadata: Metadata = { title: 'Event · Mela' };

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
  const timeZone = event.timezone;
  const base = `/events/${event.slug}`;
  const live = tickets.filter(({ status }) => status !== 'ARCHIVED');
  const rows = capacityRows(pools, live);
  const headline = headlineCapacity(rows, pools.length > 0);
  const onSale = live.filter(({ salesState }) => salesState === 'ON_SALE').length;
  const countdown = describeCountdown(event, now);
  const milestones = comingUp(event, live, now);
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
  const period = describeRange(days);

  return (
    <div className="flex flex-col gap-6">
      {event.status === 'CANCELLED' && (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>This event is cancelled</Alert.Title>
            <Alert.Description>
              Sales have stopped, and everyone who bought a ticket is owed a refund.
              {!canRefund && ' Ask an owner, admin or finance to send them.'}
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
            <Alert.Title>This event is archived</Alert.Title>
            <Alert.Description>
              It stays here for your records, and can’t be changed.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      {event.status === 'DRAFT' && canEdit && (
        <PublishScheduleNotice
          event={event}
          isReady={readiness.isReady}
          organizationId={organization.id}
          publishesAt={
            event.publishAt && formatDateTime(event.publishAt, { timeZone: event.timezone })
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
          action={<ButtonLink href={`${base}/tickets` as Route}>Add tickets</ButtonLink>}
          icon={Ticket}
          size="lg"
          title="No tickets yet"
        >
          Add your first ticket to see stock and prices here.
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-6 xl:grid-cols-3">
            {trend && sales && (
              <section aria-label="Sales over time" className="min-w-0 xl:col-span-2">
                <ListScope>
                  <Panel
                    action={<RangeTabs />}
                    className="h-full"
                    description={`${formatMoney(trend.totals.gross)} over ${period}`}
                    title="Sales"
                  >
                    {trend.totals.orders === 0 ? (
                      <EmptyState isPlain icon={ChartAreaStacked} title={`No sales in ${period}`}>
                        Sales will chart here as they come in.
                      </EmptyState>
                    ) : (
                      <SalesChart points={trend.points} />
                    )}
                  </Panel>
                </ListScope>
              </section>
            )}
            <section
              aria-label="Coming up"
              className={trend && sales ? 'min-w-0' : 'min-w-0 xl:col-span-3'}
            >
              <Panel className="h-full" title="Coming up">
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
            <section aria-label="Capacity" className="min-w-0">
              <Panel
                action={<ActionLink href={`${base}/capacity` as Route}>Manage</ActionLink>}
                className="h-full"
                title="Capacity"
              >
                <CapacityBars rows={rows} />
              </Panel>
            </section>
            {sales && sales.byTicket.length > 0 && (
              <section aria-label="Top sellers" className="min-w-0">
                <Panel className="h-full" description="By revenue" title="Top sellers">
                  <TicketSalesBars tickets={sales.byTicket} />
                </Panel>
              </section>
            )}
            <section aria-label="Ticket line-up" className="min-w-0">
              <Panel className="h-full" title="Ticket line-up">
                <SalesStateSummary counts={countSalesStates(live)} />
              </Panel>
            </section>
          </div>
        </>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {live.length > 0 && (
            <section aria-label="Tickets by category" className="flex flex-col gap-3">
              <Heading level={2} className="text-base font-semibold">
                Tickets
              </Heading>
              <EventTicketsTable
                categories={categories}
                soldByTicket={soldByTicket}
                tickets={live}
              />
              <Paragraph size="sm" className="text-muted">
                Left to sell follows each ticket&apos;s tightest limit, so tickets on a{' '}
                <TextLink href={`${base}/capacity` as Route}>shared pool</TextLink> go down
                together.
              </Paragraph>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-6">
          {' '}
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
