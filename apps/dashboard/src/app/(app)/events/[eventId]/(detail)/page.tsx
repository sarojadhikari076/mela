import { Alert, Card, EmptyStateRoot, Heading, Meter, Paragraph } from '@heroui/react';
import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import { formatDateTime, formatMoney } from '@ticketpulse/i18n';
import type { Metadata, Route } from 'next';
import NextLink from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { ButtonLink } from '../../../../../components/button-link';
import { CapacityChart } from '../../../../../components/events/capacity-chart';
import { EventImages } from '../../../../../components/events/event-images';
import { EventTicketsTable } from '../../../../../components/events/event-tickets-table';
import { SalesStateChart } from '../../../../../components/events/sales-state-chart';
import { SetupChecklist } from '../../../../../components/events/setup-checklist';
import { TextLink } from '../../../../../components/text-link';
import { PublishScheduleNotice } from '../../../../../components/events/publish-schedule-notice';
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
import {
  getActiveMembership,
  getAttention,
  getCategories,
  getEvent,
  getEventReadiness,
  getEventSales,
  getPools,
  getTicketTypes,
} from '../../../../../lib/session';

export const metadata: Metadata = { title: 'Event · TicketPulse' };

const count = (value: number) => value.toLocaleString('en-GB');

function Kpi({
  label,
  value,
  detail,
  children,
}: {
  label: string;
  value: string;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="flex flex-col gap-1">
        <span className="text-2xl font-semibold">{value}</span>
        <span className="text-sm text-muted">{detail}</span>
        {children}
      </dd>
    </div>
  );
}

function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="gap-4 p-4">
      <div className="flex items-center justify-between gap-4">
        <Heading level={2} className="text-base font-semibold">
          {title}
        </Heading>
        {action}
      </div>
      {children}
    </Card>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

  const [categories, tickets, pools, attention, readiness, sales] = await Promise.all([
    getCategories(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
    getPools(organization.id, eventId),
    getAttention(organization.id),
    getEventReadiness(organization.id, eventId),
    getEventSales(organization.id, eventId),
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

  return (
    <div className="flex flex-col gap-6">
      {event.status === 'CANCELLED' && (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>This event is cancelled</Alert.Title>
            <Alert.Description>
              Sales have stopped, and everyone who bought a ticket is owed a refund.
            </Alert.Description>
          </Alert.Content>
        </Alert>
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
        <SetupChecklist organizationId={organization.id} event={event} readiness={readiness} />
      )}

      <Card className="p-0">
        <dl className="grid grid-cols-2 border-separator lg:grid-cols-5 max-lg:[&>*:nth-child(n+3)]:border-t max-lg:[&>*:nth-child(odd)]:border-r lg:[&>*+*]:border-l [&>*]:border-separator">
          <Kpi
            detail={
              headline
                ? `of ${count(headline.capacity)} · ${headline.name}`
                : 'Add tickets to set a limit'
            }
            label="Sold"
            value={count(headline?.sold ?? 0)}
          >
            {headline && (
              <Meter
                aria-label={`${headline.name} sold`}
                className="pt-1"
                size="sm"
                value={(headline.sold / headline.capacity) * 100}
              >
                <Meter.Track>
                  <Meter.Fill />
                </Meter.Track>
              </Meter>
            )}
          </Kpi>
          <Kpi
            detail={`${count(headline?.held ?? 0)} on hold in checkouts`}
            label="Left to sell"
            value={count(headline?.left ?? 0)}
          />
          {sales && (
            <Kpi
              detail={`${count(sales.orderCount)} ${sales.orderCount === 1 ? 'order' : 'orders'}, you receive ${formatMoney(sales.organiserReceives)}`}
              label="Revenue"
              value={formatMoney(sales.gross)}
            />
          )}
          <Kpi
            detail={`of ${count(live.length)} ${live.length === 1 ? 'ticket' : 'tickets'}`}
            label="On sale now"
            value={count(onSale)}
          />
          <Kpi
            detail={formatDateTime(event.startsAt, { timeZone })}
            label={countdown.label}
            value={countdown.value}
          />
        </dl>
      </Card>

      {alerts.length > 0 && (
        <Panel
          action={<TextLink href={`${base}/tickets` as Route}>Review</TextLink>}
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
        <Card className="p-4">
          <EmptyStateRoot className="flex flex-col items-center gap-3 py-10 text-center">
            <Heading level={2} className="text-base font-semibold">
              No tickets yet
            </Heading>
            <Paragraph size="sm" className="text-muted">
              Add your first ticket to see stock and prices here.
            </Paragraph>
            <ButtonLink href={`${base}/tickets` as Route}>Add tickets</ButtonLink>
          </EmptyStateRoot>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3 [&>section>div]:h-full">
          <section aria-label="Capacity">
            <Panel
              action={<TextLink href={`${base}/capacity` as Route}>Manage</TextLink>}
              title="Capacity"
            >
              <CapacityChart rows={rows} />
            </Panel>
          </section>
          <section aria-label="Ticket line-up">
            <Panel title="Ticket line-up">
              <SalesStateChart counts={countSalesStates(live)} />
            </Panel>
          </section>
          <section aria-label="Coming up" className="lg:col-span-2 xl:col-span-1">
            <Panel title="Coming up">
              <ol className="flex flex-col gap-3">
                {milestones.map(({ id, at, title, detail }) => (
                  <li key={id} className="flex items-baseline justify-between gap-4">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium">{title}</span>
                      <span className="text-xs text-muted">{detail}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">{at}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          </section>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {live.length > 0 && (
            <section aria-label="Tickets by category" className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <Heading level={2} className="text-base font-semibold">
                  Tickets
                </Heading>
                <Paragraph size="sm" className="text-muted">
                  Left to sell follows each ticket&apos;s tightest limit, so tickets on a{' '}
                  <NextLink className="underline" href={`${base}/capacity` as Route}>
                    shared pool
                  </NextLink>{' '}
                  go down together.
                </Paragraph>
              </div>
              <EventTicketsTable categories={categories} tickets={live} />
            </section>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <Panel title="Event details">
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
                    className="break-all underline"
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
          {canEdit && event.status !== 'ARCHIVED' && event.status !== 'CANCELLED' && (
            <div id="event-images">
              <EventImages organizationId={organization.id} event={event} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
