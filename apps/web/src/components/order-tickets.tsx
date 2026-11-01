'use client';

import { buttonVariants, Skeleton, Spinner } from '@heroui/react';
import { orderTicketsControllerFind } from '@ticketpulse/api-client';
import { orderTicketsSchema, type OrderTickets } from '@ticketpulse/contracts';
import { formatDateTime, formatMoney } from '@ticketpulse/i18n';
import type { Route } from 'next';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

import { browserApi } from '../lib/browser-api';

const REFRESH_MS = 2_000;
const MAX_REFRESHES = 30;

/** Dark on white whatever the theme, because scanners need the contrast. */
function TicketCode({ credential, name }: { credential: string; name: string }) {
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
      className="mx-auto w-full max-w-64 overflow-hidden rounded-lg"
      dangerouslySetInnerHTML={{ __html: svg }}
      role="img"
    />
  ) : (
    <Skeleton className="mx-auto aspect-square w-full max-w-64 rounded-lg" />
  );
}

function TicketCard({
  ticket: { name, manualCode, credential },
  position,
  total,
}: {
  ticket: OrderTickets['tickets'][number];
  position: number;
  total: number;
}) {
  return (
    <li className="flex flex-col gap-3 rounded-lg bg-surface p-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-semibold">{name}</h2>
        <span className="text-sm text-muted">
          {position} of {total}
        </span>
      </div>
      {credential ? (
        <TicketCode credential={credential} name={name} />
      ) : (
        <p className="text-danger">This ticket is no longer valid.</p>
      )}
      <p className="text-center text-sm text-muted">
        Can&apos;t scan? Quote <span className="font-mono text-foreground">{manualCode}</span>
      </p>
    </li>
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
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">We can&apos;t open this order</h1>
        <p className="text-muted">Use the link in your confirmation email.</p>
        <Link className={buttonVariants()} href="/">
          Back to TicketPulse
        </Link>
      </div>
    );
  }

  if (!order) {
    return <Skeleton className="h-96 rounded-lg" />;
  }

  const { eventName, eventSlug, startsAt, timezone, venueName, city, tickets } = order;
  const others = order.items.filter(({ name }) => !tickets.some((ticket) => ticket.name === name));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1 text-center">
        <h1 className="font-display text-3xl font-bold">{eventName}</h1>
        <p>{formatDateTime(startsAt, { timeZone: timezone })}</p>
        <p className="text-muted">{[venueName, city].filter(Boolean).join(', ')}</p>
      </header>

      {order.isReady ? (
        <ul className="flex flex-col gap-4">
          {tickets.map((ticket, index) => (
            <TicketCard
              key={ticket.id}
              position={index + 1}
              ticket={ticket}
              total={tickets.length}
            />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <Spinner />
          <p>Your tickets are being prepared.</p>
        </div>
      )}

      {others.length > 0 && (
        <section className="flex flex-col gap-2 rounded-lg bg-surface p-4">
          <h2 className="font-semibold">Also in your order</h2>
          <ul className="text-sm">
            {others.map(({ id, name, quantity }) => (
              <li key={id}>
                {quantity} × {name}
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="flex flex-col items-center gap-1 text-sm text-muted">
        <p>
          Order {order.code} · {formatMoney(order.total)}
        </p>
        <Link className="underline" href={`/e/${eventSlug}` as Route}>
          About this event
        </Link>
      </footer>
    </div>
  );
}
