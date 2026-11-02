import { ChartAreaStacked, Ticket } from '@gravity-ui/icons';
import { Alert } from '@heroui/react';
import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import { formatCount, formatDateTime, formatMoney, formatPercent } from '@ticketpulse/i18n';
import { EmptyState } from '@ticketpulse/ui';
import type { Metadata, Route } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { ActionLink } from '../../../../../components/action-link';
import { ButtonLink } from '../../../../../components/button-link';
import { CapacityBars } from '../../../../../components/charts/capacity-bars';
import { Kpi, KpiGroup } from '../../../../../components/charts/kpi';
import { RangeTabs } from '../../../../../components/charts/range-tabs';
import { SalesChart } from '../../../../../components/charts/sales-chart';
import { SalesStateSummary } from '../../../../../components/charts/sales-state-summary';
import { Sparkline } from '../../../../../components/charts/sparkline';
import { TicketSalesBars } from '../../../../../components/charts/ticket-sales-bars';
import { ListScope } from '../../../../../components/data/list-scope';
import { EventTicketsTable } from '../../../../../components/events/event-tickets-table';
import { PublishScheduleNotice } from '../../../../../components/events/publish-schedule-notice';
import { SetupChecklist } from '../../../../../components/events/setup-checklist';
import { RefundRunPanel } from '../../../../../components/orders/refund-run-panel';
import { Panel } from '../../../../../components/panel';
import { TextLink } from '../../../../../components/text-link';
import { ATTENTION_ICONS, describeAttention } from '../../../../../lib/attention-labels';
import {
  capacityRows,
  comingUp,
  countSalesStates,
  describeCountdown,
  headlineCapacity,
  requestTime,
} from '../../../../../lib/event-summary';
import {
  EVENT_TYPE_LABELS,
  FEE_MODE_LABELS,
  REFUND_POLICY_LABELS,
} from '../../../../../lib/event-status';
import { canRefundOrders } from '../../../../../lib/roles';
import { describeRange, readSalesRange } from '../../../../../lib/sales-range';
import {
  getActiveMembership,
  getAttention,
  getCategories,
  getEvent,
  getEventReadiness,
  getEventSales,
  getEventTrend,
  getPools,
  getTicketTypes,
} from '../../../../../lib/session';

export const metadata: Metadata = { title: 'Event · TicketPulse' };

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ days?: string | string[] }>;
}) {
  const { eventId } = await params;
  const days = readSalesRange((await searchParams).days);
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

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
  const base = `/events/${event.id}`;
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
  const canEdit = EVENT_EDITOR_ROLES.includes(organization.role);
  const canRefund = canRefundOrders(organization.role);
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

      <KpiGroup columns={sales ? 4 : 3}>
        {sales && (
          <Kpi
            detail={`${formatCount(sales.orderCount)} ${sales.orderCount === 1 ? 'order' : 'orders'}, you receive ${formatMoney(sales.organiserReceives)}`}
            label="Revenue"
            value={formatMoney(sales.gross)}
          >
            {trend && <Sparkline values={trend.points.map(({ gross }) => gross.amountMinor)} />}
          </Kpi>
        )}
        <Kpi
          detail={
            headline
              ? `of ${formatCount(headline.capacity)} · ${headline.name}`
              : 'Add tickets to set a limit'
          }
          label="Sold"
          trend={
            headline && (
              <span className="text-sm text-muted tabular-nums">
                {formatPercent(headline.sold / headline.capacity)}
              </span>
            )
          }
          value={formatCount(headline?.sold ?? 0)}
        >
          {headline && (
            <span aria-hidden className="block h-1.5 overflow-hidden rounded-sm bg-default">
              <span
                className="block h-full bg-accent"
                style={{ width: `${String((headline.sold / headline.capacity) * 100)}%` }}
              />
            </span>
          )}
        </Kpi>
        <Kpi
          detail={`${formatCount(headline?.held ?? 0)} on hold · ${formatCount(onSale)} of ${formatCount(live.length)} tickets on sale`}
          label="Left to sell"
          value={formatCount(headline?.left ?? 0)}
        />
        <Kpi
          detail={formatDateTime(event.startsAt, { timeZone })}
          label={countdown.label}
          value={countdown.value}
        />
      </KpiGroup>

      {alerts.length > 0 && (
        <Panel
          action={<ActionLink href={`${base}/tickets` as Route}>Review</ActionLink>}
          title="Needs your attention"
        >
          <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
            {alerts.map((item) => {
              const Icon = ATTENTION_ICONS[item.kind];

              return (
                <li key={`${item.kind}-${item.ticketTypeId}`} className="flex items-start gap-3">
                  <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">{item.ticketName}</span>
                    <span className="text-xs text-muted">{describeAttention(item)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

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
              <h2 className="text-base font-semibold">Tickets</h2>
              <EventTicketsTable
                categories={categories}
                soldByTicket={soldByTicket}
                tickets={live}
              />
              <p className="text-sm text-muted">
                Left to sell follows each ticket&apos;s tightest limit, so tickets on a{' '}
                <TextLink href={`${base}/capacity` as Route}>shared pool</TextLink> go down
                together.
              </p>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <Panel
            action={
              canEdit &&
              isEditable && <ActionLink href={`${base}/settings` as Route}>Edit</ActionLink>
            }
            title="Event details"
          >
            <dl className="flex flex-col gap-3">
              <Fact label="Starts">{formatDateTime(event.startsAt, { timeZone })}</Fact>
              <Fact label="Ends">{formatDateTime(event.endsAt, { timeZone })}</Fact>
              <Fact label="Type">{EVENT_TYPE_LABELS[event.eventType]}</Fact>
              <Fact label="Venue">
                {event.venueName}
                <span className="block text-muted">
                  {event.venueAddress}, {event.city}
                </span>
              </Fact>
              <Fact label="Web address">
                {event.status === 'PUBLISHED' || event.status === 'CANCELLED' ? (
                  <a
                    className="break-all underline decoration-muted/50 hover:decoration-current"
                    href={`${process.env.WEB_URL ?? ''}/e/${event.slug}`}
                    rel="noreferrer"
                    target="_blank"
                  >
                    /e/{event.slug}
                  </a>
                ) : (
                  <span className="break-all">/e/{event.slug}</span>
                )}
              </Fact>
              <Fact label="Age">
                {event.minimumAge === null ? 'All ages' : `${String(event.minimumAge)} and over`}
              </Fact>
              <Fact label="Refund policy">
                {event.refundPolicy === null
                  ? 'Not chosen yet'
                  : event.refundPolicy === 'CUSTOM'
                    ? event.refundPolicyDetails
                    : REFUND_POLICY_LABELS[event.refundPolicy]}
              </Fact>
              <Fact label="TicketPulse fee">{FEE_MODE_LABELS[event.feeMode]}</Fact>
              {event.summary && <Fact label="Summary">{event.summary}</Fact>}
              {event.description && (
                <Fact label="About">
                  <span className="line-clamp-6 whitespace-pre-line">{event.description}</span>
                </Fact>
              )}
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
