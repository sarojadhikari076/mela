import { CircleQuestion, CircleXmark, Ticket } from '@gravity-ui/icons';
import { buttonVariants, Heading, Paragraph, Skeleton } from '@heroui/react';
import type { PublicEvent } from '@mela/contracts';
import { EmptyState, EventPage } from '@mela/ui';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { TicketPicker } from '../../../components/event/ticket-picker';
import { EventImage } from '../../../components/event-image';
import { eventStructuredData, toScriptJson } from '../../../lib/event-structured-data';
import {
  displayPrice,
  getAvailability,
  getPublicEvent,
  toPageContent,
  toAddOnRows,
  toSections,
} from '../../../lib/public-events';
import { SITE_NAME, siteUrl } from '../../../lib/site';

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
    return { title: 'Event not found' };
  }

  const title = event.name;
  // openGraph and twitter titles do not go through `title.template`, so they carry the
  // brand themselves or a shared card reads as a bare event name.
  const shareTitle = `${event.name} · ${SITE_NAME}`;
  const description = event.summary || `${event.name}, by ${event.organiserName}.`;
  const images = event.coverImageUrl ? [event.coverImageUrl] : undefined;

  return {
    title,
    description,
    alternates: { canonical: `/e/${slug}` },
    openGraph: { title: shareTitle, description, type: 'website', url: `/e/${slug}`, images },
    twitter: {
      card: images ? 'summary_large_image' : 'summary',
      title: shareTitle,
      description,
      images,
    },
  };
}

export type FromPriceProps = { slug: string };

async function FromPrice({ slug }: FromPriceProps) {
  const price = displayPrice((await getAvailability(slug))?.fromPrice ?? null);

  return (
    price && <Paragraph>{price === 'Free' ? price : `From ${price}, all fees included`}</Paragraph>
  );
}

export type LiveTicketsProps = { event: PublicEvent };

async function LiveTickets({ event }: LiveTicketsProps) {
  const { slug, timezone: timeZone } = event;
  const availability = await getAvailability(slug);

  if (!availability) {
    return (
      <EmptyState icon={Ticket} title="Tickets can't be shown right now">
        This is on our side, not yours. Try again shortly.
      </EmptyState>
    );
  }

  const structuredData = (
    <script
      dangerouslySetInnerHTML={{
        __html: toScriptJson(eventStructuredData(event, availability, `${siteUrl()}/e/${slug}`)),
      }}
      id="event-ld"
      type="application/ld+json"
    />
  );

  if (availability.saleStatus === 'CANCELLED') {
    return (
      <>
        {structuredData}
        <EmptyState icon={CircleXmark} title="This event has been cancelled">
          The organiser will contact ticket holders about refunds.
        </EmptyState>
      </>
    );
  }

  if (availability.categories.length === 0) {
    return (
      <>
        {/* An event with nothing on sale yet is still an event, as the cancelled branch is. */}
        {structuredData}
        <EmptyState icon={Ticket} title="No tickets are on sale yet">
          Check back soon, or follow the organiser for news.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      {structuredData}
      {availability.saleStatus === 'ENDED' && (
        <Paragraph className="text-muted">
          This event has ended, so tickets are no longer on sale.
        </Paragraph>
      )}
      <TicketPicker
        addOnRows={toAddOnRows(availability, timeZone)}
        addOns={availability.addOns}
        eventSlug={slug}
        fromPrice={displayPrice(availability.fromPrice)}
        sections={toSections(availability, timeZone)}
        tickets={availability.categories.flatMap(({ tickets }) => tickets)}
      />
    </>
  );
}

function TicketsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading tickets"
      className="flex flex-col gap-3"
      role="status"
    >
      <Skeleton className="h-5 w-32 rounded-md" />
      <div className="flex flex-col gap-px overflow-hidden rounded-lg">
        <Skeleton className="h-20 w-full rounded-none" />
        <Skeleton className="h-20 w-full rounded-none" />
        <Skeleton className="h-20 w-full rounded-none" />
      </div>
    </div>
  );
}

export default async function PublicEventPage({ params }: Props) {
  const { slug } = await params;
  const event = slug === BUILD_CHECK_SLUG ? null : await getPublicEvent(slug);

  if (!event) {
    notFound();
  }

  return (
    <main className="w-full pb-12">
      <EventPage
        Image={EventImage}
        brand={event.brandColor}
        content={toPageContent(event)}
        fromPrice={
          <Suspense fallback={<Skeleton className="h-6 w-48 rounded-md" />}>
            <FromPrice slug={slug} />
          </Suspense>
        }
        tickets={
          <Suspense fallback={<TicketsSkeleton />}>
            <LiveTickets event={event} />
          </Suspense>
        }
      />
      {/* Storefront only, so the dashboard's preview doesn't offer it. Decision 265. */}
      <aside
        aria-label="Help at this event"
        className="mx-auto flex w-full max-w-site flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-8"
      >
        <div className="flex flex-col gap-0.5">
          <Heading
            level={2}
            className="text-base font-semibold normal-case [font-family:inherit] [font-stretch:100%]"
          >
            Lost something, or need help?
          </Heading>
          <Paragraph size="sm" className="text-muted">
            Tell {event.organiserName} about lost property or a problem at the event.
          </Paragraph>
        </div>
        <Link
          className={buttonVariants({ variant: 'secondary', className: 'self-start sm:self-auto' })}
          href={`/e/${slug}/help` as Route}
        >
          <CircleQuestion aria-hidden />
          Report a problem
        </Link>
      </aside>
    </main>
  );
}
