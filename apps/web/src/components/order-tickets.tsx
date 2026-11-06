'use client';

import { ArrowDownToLine, Calendar, CircleExclamation, MapPin, Printer } from '@gravity-ui/icons';
import { Button, buttonVariants, Heading, Link, Paragraph, Skeleton, Spinner } from '@heroui/react';
import { orderTicketsControllerFind, orderTicketsControllerPdf } from '@ticketpulse/api-client';
import { googleCalendarUrl, orderTicketsSchema, toIcs } from '@ticketpulse/contracts';
import type { CalendarEvent, OrderTickets } from '@ticketpulse/contracts';
import { formatLongDate, formatMoney, formatTime } from '@ticketpulse/i18n';
import { arriveAfter, EmptyState } from '@ticketpulse/ui';
import type { Route } from 'next';
import NextLink from 'next/link';
import { useParams } from 'next/navigation';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

import { browserApi } from '../lib/browser-api';

const REFRESH_MS = 2_000;
const MAX_REFRESHES = 30;

export type TicketCodeProps = { credential: string; name: string };

/** Dark on white whatever the theme, because scanners need the contrast. */
function TicketCode({ credential, name }: TicketCodeProps) {
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    void QRCode.toString(credential, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    }).then(setSvg);
  }, [credential]);

  return svg ? (
    <div
      aria-label={`QR code for ${name}`}
      className="mx-auto w-full max-w-64 overflow-hidden rounded-lg bg-white"
      dangerouslySetInnerHTML={{ __html: svg }}
      role="img"
    />
  ) : (
    <Skeleton className="mx-auto aspect-square w-full max-w-64 rounded-lg" />
  );
}

export type TicketStubProps = {
  order: OrderTickets;
  ticket: OrderTickets['tickets'][number];
  position: number;
  total: number;
};

/** The signature motif from doc 04: a stub with notches, on issued tickets only. */
function TicketStub({
  order: { eventName, startsAt, timezone: timeZone, venueName, city },
  ticket: { name, manualCode, credential, holderName },
  position,
  total,
}: TicketStubProps) {
  return (
    // Doc 04: on success the ticket prints. One at a time, in the order they were bought, which
    // is the one moment in the whole journey worth a long duration.
    <li className="print-ticket break-inside-avoid" style={arriveAfter((position - 1) * 140)}>
      <article
        aria-label={`Ticket ${String(position)} of ${String(total)}: ${name}`}
        className="ticket-stub flex flex-col rounded-xl border border-border bg-surface [--stub-at:9.5rem]"
      >
        <div className="flex h-[9.5rem] flex-col justify-between gap-2 p-5">
          <div className="flex items-start justify-between gap-4">
            <Paragraph size="xs" className="font-medium text-muted">
              Ticket {position} of {total}
            </Paragraph>
            <Paragraph size="xs" className="font-mono text-muted">
              {manualCode}
            </Paragraph>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <Heading
              level={2}
              className="truncate text-lg font-bold normal-case [font-family:inherit] [font-stretch:100%]"
            >
              {eventName}
            </Heading>
            <Paragraph className="truncate font-medium">
              {name} · {holderName}
            </Paragraph>
            <Paragraph size="sm" className="truncate text-muted">
              {formatLongDate(startsAt, { timeZone })}, {formatTime(startsAt, { timeZone })} ·{' '}
              {venueName}, {city}
            </Paragraph>
          </div>
        </div>
        <div className="flex flex-col gap-3 border-t border-dashed border-border p-5">
          {credential ? (
            <TicketCode credential={credential} name={name} />
          ) : (
            <Paragraph className="flex items-center justify-center gap-2 py-8 font-medium text-danger">
              <CircleExclamation aria-hidden />
              This ticket is no longer valid.
            </Paragraph>
          )}
          <Paragraph size="sm" className="text-center text-muted">
            Can&apos;t scan? Quote{' '}
            <span className="font-mono font-medium text-foreground">{manualCode}</span>
          </Paragraph>
        </div>
      </article>
    </li>
  );
}

function calendarEventOf(order: OrderTickets, url: string): CalendarEvent {
  return {
    id: order.code,
    title: order.eventName,
    startsAt: order.startsAt,
    endsAt: order.endsAt,
    location: [order.venueName, order.venueAddress, order.city].join(', '),
    description: `Your tickets, order ${order.code}: ${url}`,
    url,
  };
}

/** The token stays in the fragment and a header, so it never reaches a URL a server logs. */
async function downloadPdf(code: string) {
  const { data } = await orderTicketsControllerPdf({
    client: browserApi,
    path: { code },
    headers: { 'x-order-token': window.location.hash.slice(1) },
    parseAs: 'blob',
  }).catch(() => ({ data: undefined }));

  if (!(data instanceof Blob)) {
    return;
  }

  const url = URL.createObjectURL(data);
  const link = document.createElement('a');

  link.href = url;
  link.download = `tickets-${code}.pdf`;
  link.click();
  // After the browser has picked the file up, which a click doesn't wait for.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

export type OrderActionsProps = { order: OrderTickets };

function OrderActions({ order }: OrderActionsProps) {
  const calendar = calendarEventOf(order, window.location.href);
  const place = [order.venueName, order.venueAddress, order.city].join(', ');
  const ics = `data:text/calendar;charset=utf-8,${encodeURIComponent(toIcs(calendar))}`;
  const secondary = buttonVariants({ size: 'sm', variant: 'secondary' });

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <a className={secondary} href={googleCalendarUrl(calendar)} rel="noreferrer" target="_blank">
        <Calendar aria-hidden />
        Google Calendar
      </a>
      <a className={secondary} download={`${order.code}.ics`} href={ics}>
        <ArrowDownToLine aria-hidden />
        Apple or Outlook
      </a>
      <a
        className={secondary}
        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`}
        rel="noreferrer"
        target="_blank"
      >
        <MapPin aria-hidden />
        Directions
      </a>
      {order.tickets.some(({ status }) => status === 'VALID') && (
        <Button size="sm" variant="secondary" onPress={() => void downloadPdf(order.code)}>
          <ArrowDownToLine aria-hidden />
          Download PDF
        </Button>
      )}
      <Button
        size="sm"
        variant="secondary"
        onPress={() => {
          window.print();
        }}
      >
        <Printer aria-hidden />
        Print
      </Button>
    </div>
  );
}

export function OrderTicketsView() {
  const { code } = useParams<{ code: string }>();
  const [order, setOrder] = useState<OrderTickets | null>(null);
  const [isMissing, setIsMissing] = useState(false);

  useEffect(() => {
    const token = window.location.hash.slice(1);
    let refreshes = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function load() {
      const { data } = await orderTicketsControllerFind({
        client: browserApi,
        path: { code },
        headers: { 'x-order-token': token },
      }).catch(() => ({ data: undefined }));

      if (!data) {
        setIsMissing(true);
        return;
      }

      const loaded = orderTicketsSchema.parse(data);

      setOrder(loaded);

      if (!loaded.isReady && refreshes < MAX_REFRESHES) {
        refreshes += 1;
        timer = setTimeout(() => void load(), REFRESH_MS);
      }
    }

    void load();

    return () => {
      clearTimeout(timer);
    };
  }, [code]);

  if (isMissing) {
    return (
      <EmptyState
        action={
          <NextLink className={buttonVariants()} href="/find-tickets">
            Find my tickets
          </NextLink>
        }
        icon={CircleExclamation}
        size="lg"
        title="We can't open this order"
      >
        Use the link in your confirmation email, in full, or get a code by email instead.
      </EmptyState>
    );
  }

  if (!order) {
    return (
      <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-6" role="status">
        <Skeleton className="h-10 w-3/4 rounded-md" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  const { eventName, eventSlug, startsAt, timezone: timeZone, venueName, city, tickets } = order;
  const others = order.items.filter(({ name }) => !tickets.some((ticket) => ticket.name === name));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={1} className="text-2xl sm:text-3xl">
            {eventName}
          </Heading>
          <Paragraph>
            {formatLongDate(startsAt, { timeZone })}, {formatTime(startsAt, { timeZone })}
          </Paragraph>
          <Paragraph className="text-muted">
            {[venueName, city].filter(Boolean).join(', ')}
          </Paragraph>
        </div>
        <OrderActions order={order} />
      </header>

      {order.isReady ? (
        <ul className="flex flex-col gap-4">
          {tickets.map((ticket, index) => (
            <TicketStub
              key={ticket.id}
              order={order}
              position={index + 1}
              ticket={ticket}
              total={tickets.length}
            />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <Spinner />
          <Paragraph>Your tickets are being prepared.</Paragraph>
        </div>
      )}

      {others.length > 0 && (
        <section className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
          <Heading
            level={2}
            className="text-sm font-semibold normal-case [font-family:inherit] [font-stretch:100%]"
          >
            Also in your order
          </Heading>
          <ul className="text-sm">
            {others.map(({ id, name, quantity, choices }) => (
              <li key={id}>
                {quantity} × {name}
                {choices.length > 0 && <span className="text-muted"> ({choices.join(', ')})</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="flex flex-col gap-3 border-t border-separator pt-4 text-sm text-muted print:hidden">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs">Order</dt>
            <dd className="text-foreground">
              {order.code} · {formatMoney(order.total)}
            </dd>
          </div>
          <div>
            <dt className="text-xs">Refunds</dt>
            <dd className="text-foreground">{order.refundPolicy}</dd>
          </div>
          {order.minimumAge !== null && (
            <div>
              <dt className="text-xs">Age limit</dt>
              <dd className="text-foreground">{order.minimumAge} and over. ID may be checked.</dd>
            </div>
          )}
        </dl>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <NextLink className="underline underline-offset-4" href={`/e/${eventSlug}` as Route}>
            About this event
          </NextLink>
          {/* The order's token rides in the fragment, so the report is linked to this order. */}
          <Link
            className="underline underline-offset-4"
            href={`/e/${eventSlug}/help?order=${order.code}${typeof window === 'undefined' ? '' : window.location.hash}`}
          >
            Lost something, or a problem? Report it
          </Link>
        </div>
      </footer>
    </div>
  );
}
