import { buttonVariants, Skeleton } from '@heroui/react';
import { EventPage } from '@ticketpulse/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { TicketPicker } from '../../../components/ticket-picker';
import {
  displayPrice,
  getAvailability,
  getPublicEvent,
  toPageContent,
  toSections,
} from '../../../lib/public-events';

/**
 * Cache Components needs one path to check the route against at build time, when no API is
 * running. Real events are rendered on their first visit.
 */
const BUILD_CHECK_SLUG = '__build-check__';

type Props = { params: Promise<{ slug: string }> };

/** The event is cached and every buyer's tickets stream in, so a blocking shell costs little. */
export const instant = false;

export function generateStaticParams() {
  return [{ slug: BUILD_CHECK_SLUG }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const event = slug === BUILD_CHECK_SLUG ? null : await getPublicEvent(slug);

  if (!event) {
    return { title: 'Event not found · TicketPulse' };
  }

  const title = `${event.name} · TicketPulse`;
  const description = event.summary || `${event.name}, by ${event.organiserName}.`;
  const images = event.coverImageUrl ? [event.coverImageUrl] : undefined;

  return {
    title,
    description,
    openGraph: { title, description, type: 'website', images },
    twitter: { card: images ? 'summary_large_image' : 'summary', title, description, images },
  };
}

async function FromPrice({ slug }: { slug: string }) {
  const price = displayPrice((await getAvailability(slug))?.fromPrice ?? null);

  return price && <p>{price === 'Free' ? price : `From ${price}, all fees included`}</p>;
}

async function LiveTickets({ slug, timeZone }: { slug: string; timeZone: string }) {
  const availability = await getAvailability(slug);

  if (!availability) {
    return <p className="text-muted">Tickets can&apos;t be shown right now. Try again shortly.</p>;
  }

  if (availability.saleStatus === 'CANCELLED') {
    return (
      <p>This event has been cancelled. The organiser will contact ticket holders about refunds.</p>
    );
  }

  if (availability.categories.length === 0) {
    return <p className="text-muted">No tickets are on sale yet.</p>;
  }

  return (
    <>
      {availability.saleStatus === 'ENDED' && <p>This event has ended.</p>}
      <TicketPicker
        eventSlug={slug}
        sections={toSections(availability, timeZone)}
        tickets={availability.categories.flatMap(({ tickets }) => tickets)}
      />
    </>
  );
}

function TicketsSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-20 rounded-lg" />
      <Skeleton className="h-20 rounded-lg" />
    </div>
  );
}

/** Pinned to the bottom on phones, where the tickets are a scroll away (doc 04). */
async function GetTicketsBar({ slug }: { slug: string }) {
  const price = displayPrice((await getAvailability(slug))?.fromPrice ?? null);

  return (
    price && (
      <div className="fixed inset-x-0 bottom-0 flex items-center justify-between gap-4 border-t border-border bg-background p-4 lg:hidden">
        <span className="font-semibold">{price === 'Free' ? price : `From ${price}`}</span>
        <a className={buttonVariants()} href="#tickets">
          Get tickets
        </a>
      </div>
    )
  );
}

export default async function PublicEventPage({ params }: Props) {
  const { slug } = await params;
  const event = slug === BUILD_CHECK_SLUG ? null : await getPublicEvent(slug);

  if (!event) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-6xl pb-24 lg:pb-0">
      <EventPage
        content={toPageContent(event)}
        fromPrice={
          <Suspense fallback={<Skeleton className="h-6 w-48 rounded-lg" />}>
            <FromPrice slug={slug} />
          </Suspense>
        }
        tickets={
          <Suspense fallback={<TicketsSkeleton />}>
            <LiveTickets slug={slug} timeZone={event.timezone} />
          </Suspense>
        }
      />
      <Suspense fallback={null}>
        <GetTicketsBar slug={slug} />
      </Suspense>
    </main>
  );
}
