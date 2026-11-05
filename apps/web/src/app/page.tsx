import { Calendar } from '@gravity-ui/icons';
import { buttonVariants, Skeleton } from '@heroui/react';
import type { PublicEventCard } from '@ticketpulse/contracts';
import { formatLongDate } from '@ticketpulse/i18n';
import { artworkGradient, EmptyState } from '@ticketpulse/ui';
import type { Route } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { getUpcomingEvents } from '../lib/public-events';

const CARD_SKELETONS = 3;

export type EventCardProps = { event: PublicEventCard };

function EventCard({ event }: EventCardProps) {
  const { slug, name, startsAt, timezone: timeZone, venueName, city, coverImageUrl } = event;

  return (
    <li>
      <Link
        className="group flex flex-col gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus"
        href={`/e/${slug}` as Route}
      >
        <div
          className="relative aspect-[2/1] overflow-hidden rounded-lg"
          style={coverImageUrl ? undefined : { backgroundImage: artworkGradient(event.id) }}
        >
          {coverImageUrl && (
            <Image
              fill
              alt=""
              className="object-cover transition-transform duration-200 group-hover:scale-[1.02] motion-reduce:transition-none"
              sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
              src={coverImageUrl}
            />
          )}
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-medium text-muted">{formatLongDate(startsAt, { timeZone })}</p>
          <p className="text-lg font-semibold break-words group-hover:underline">{name}</p>
          <p className="text-sm text-muted">
            {venueName}, {city}
          </p>
        </div>
      </Link>
    </li>
  );
}

async function UpcomingEvents() {
  // Made on request, from the minute-long cache of events. Built ahead, the list was whatever the
  // build saw, which with no API is nothing on sale, until a visit a minute later refreshed it.
  await connection();

  const events = await getUpcomingEvents();

  if (events.length === 0) {
    return (
      <EmptyState icon={Calendar} size="lg" title="Nothing on sale right now">
        New events appear here as organisers publish them.
      </EmptyState>
    );
  }

  return (
    <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </ul>
  );
}

function EventsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading events"
      className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3"
      role="status"
    >
      {Array.from({ length: CARD_SKELETONS }, (_, index) => (
        <div key={index} className="flex flex-col gap-3">
          <Skeleton className="aspect-2/1 rounded-lg" />
          <Skeleton className="h-5 w-3/4 rounded-md" />
          <Skeleton className="h-4 w-1/2 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-4 py-10 sm:px-8 sm:py-16">
      <header className="flex max-w-3xl flex-col gap-4">
        <h1 className="text-4xl leading-[1.05] sm:text-6xl">Find your next night out</h1>
        <p className="text-lg text-pretty text-muted">
          Festivals, gigs and independent events. The price you see is the price you pay, with every
          fee included.
        </p>
      </header>
      <section aria-label="Upcoming events" className="flex flex-col gap-6">
        <h2 className="text-xl">On sale now</h2>
        <Suspense fallback={<EventsSkeleton />}>
          <UpcomingEvents />
        </Suspense>
      </section>
      <aside
        aria-label="For organisers"
        className="flex flex-col items-start justify-between gap-4 rounded-xl border border-separator p-6 sm:flex-row sm:items-center sm:p-8"
      >
        <div className="flex flex-col gap-1">
          <p className="text-lg font-semibold">Putting on an event?</p>
          <p className="text-pretty text-muted">
            Sell with honest prices, shared capacity and a door app that works with no signal.
          </p>
        </div>
        <Link className={buttonVariants({ variant: 'tertiary' })} href="/organisers">
          Sell tickets with TicketPulse
        </Link>
      </aside>
    </main>
  );
}
