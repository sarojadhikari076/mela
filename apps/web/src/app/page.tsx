import { Calendar } from '@gravity-ui/icons';
import { buttonVariants, Heading, Paragraph, Skeleton } from '@heroui/react';
import type { PublicEventCard } from '@mela/contracts';
import { formatLongDate, withBikramSambat } from '@mela/i18n';
import { arriveAfter, artworkGradient, EmptyState } from '@mela/ui';
import type { Metadata, Route } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { AppLink } from '../components/app-link';
import { HeroSection } from '../components/hero-section';
import { getUpcomingEvents } from '../lib/public-events';

const CARD_SKELETONS = 3;

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

/**
 * The soonest event, as a poster beside the hero's words. Doc 04 says the artwork brings the
 * colour on buyer pages, so the right-hand side of the front door is a real event rather than an
 * illustration: it is the strongest thing the site has to show, and it is somewhere to click.
 *
 * Streamed inside Suspense, like the list below, so the hero's words still prerender.
 */
async function FeaturedEvent() {
  await connection();

  const [event] = await getUpcomingEvents();

  if (!event) {
    return null;
  }

  const { id, slug, name, startsAt, timezone: timeZone, venueName, city, coverImageUrl } = event;

  return (
    <AppLink
      className="group lift press block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-focus"
      href={`/e/${slug}` as Route}
    >
      <article
        className="relative aspect-4/5 overflow-hidden rounded-xl border border-separator"
        style={coverImageUrl ? undefined : { backgroundImage: artworkGradient(id) }}
      >
        {coverImageUrl && (
          <Image
            fill
            priority
            alt=""
            className="object-cover transition-transform duration-(--duration-slow) ease-move group-hover:scale-[1.03] motion-reduce:transition-none"
            sizes="(min-width: 1024px) 420px, (min-width: 640px) 60vw, 100vw"
            src={coverImageUrl}
          />
        )}
        <Paragraph
          size="xs"
          className="absolute top-4 left-4 rounded-full bg-black/55 px-3 py-1 font-semibold tracking-[0.14em] text-white uppercase backdrop-blur-sm"
        >
          Next up
        </Paragraph>
        {/* The scrim stays dark in both themes, like the sign-in artwork, so the type on it is
            always white on dark and never has to be measured twice. */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-linear-to-t from-black/90 via-black/55 to-transparent p-5 pt-20 text-white">
          {/* The scrim is dark in both themes, so this takes its white rather than the
              theme's foreground, which would be near-black in light mode. */}
          <Heading level={2} className="text-2xl leading-[1.05] wrap-break-word text-inherit">
            {name}
          </Heading>
          <Paragraph size="sm" className="text-white/80">
            {withBikramSambat(formatLongDate(startsAt, { timeZone }), startsAt, { timeZone })} ·{' '}
            {venueName}, {city}
          </Paragraph>
        </div>
      </article>
    </AppLink>
  );
}

function FeaturedSkeleton() {
  return <Skeleton aria-label="Loading the next event" className="aspect-4/5 rounded-xl" />;
}

export type EventCardProps = { event: PublicEventCard; position: number };

function EventCard({ event, position }: EventCardProps) {
  const { slug, name, startsAt, timezone: timeZone, venueName, city, coverImageUrl } = event;

  return (
    <li className="arrive" style={arriveAfter(position * 70)}>
      <AppLink
        className="group lift press flex flex-col gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus"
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
              className="object-cover transition-transform duration-(--duration-base) ease-move group-hover:scale-[1.02] motion-reduce:transition-none"
              sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
              src={coverImageUrl}
            />
          )}
        </div>
        <div className="flex flex-col gap-0.5">
          <Paragraph size="sm" className="font-medium text-muted">
            {withBikramSambat(formatLongDate(startsAt, { timeZone }), startsAt, { timeZone })}
          </Paragraph>
          <Paragraph className="text-lg font-semibold break-words group-hover:underline">
            {name}
          </Paragraph>
          <Paragraph size="sm" className="text-muted">
            {venueName}, {city}
          </Paragraph>
        </div>
      </AppLink>
    </li>
  );
}

async function UpcomingEvents() {
  // Made on request, from the minute-long cache of events. Built ahead, the list would be whatever
  // the build saw, which with no API is nothing on sale.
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
      {events.map((event, position) => (
        <EventCard key={event.id} event={event} position={position} />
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
    <main className="flex w-full flex-1 flex-col">
      {/*
        The same hero as the organisers' page, down to its height: it is the one place every
        visitor lands, and crossing between the two should feel like one site. Where that page
        puts its product figures, this one puts a real event.
      */}
      <HeroSection>
        <div className="flex flex-col gap-6">
          {/* A step below the organisers' hero on purpose: five long words at 7xl wrap to four
              lines in this column. The heroes match in height, not in type size. */}
          <Heading level={1} className="text-4xl leading-[1.0] text-balance sm:text-6xl">
            Find your next night out
          </Heading>
          <Paragraph className="max-w-xl text-xl text-pretty text-muted">
            Festivals, gigs and independent events. The price you see is the price you pay, with
            every fee included.
          </Paragraph>
        </div>
        <Suspense fallback={<FeaturedSkeleton />}>
          <FeaturedEvent />
        </Suspense>
      </HeroSection>
      <div className="mx-auto flex w-full max-w-site flex-1 flex-col gap-12 px-4 py-12 sm:px-8 sm:py-16">
        <section aria-label="Upcoming events" className="flex flex-col gap-6">
          <Heading level={2} className="text-xl">
            On sale now
          </Heading>
          <Suspense fallback={<EventsSkeleton />}>
            <UpcomingEvents />
          </Suspense>
        </section>
        <aside
          aria-label="For organisers"
          className="reveal flex flex-col items-start justify-between gap-4 rounded-xl border border-separator p-6 sm:flex-row sm:items-center sm:p-8"
        >
          <div className="flex flex-col gap-1">
            <Paragraph className="text-lg font-semibold">Putting on an event?</Paragraph>
            <Paragraph className="text-pretty text-muted">
              Sell with honest prices, shared capacity and a door app that works with no signal.
            </Paragraph>
          </div>
          <Link className={buttonVariants({ variant: 'tertiary' })} href="/organisers">
            Sell tickets with Mela
          </Link>
        </aside>
      </div>
    </main>
  );
}
