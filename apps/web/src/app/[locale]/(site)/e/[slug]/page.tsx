import { CircleQuestion, CircleXmark, Ticket } from '@gravity-ui/icons';
import { buttonVariants, Paragraph, Skeleton } from '@heroui/react';
import type { PublicEvent } from '@mela/contracts';
import { EmptyState, EventPage } from '@mela/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { LoadError } from '../../../../../components/discovery/load-error';
import { CopyButton } from '../../../../../components/event/copy-button';
import { EventLinks } from '../../../../../components/event/event-links';
import { OrganiserCard } from '../../../../../components/event/organiser-card';
import { ShareButton } from '../../../../../components/event/share-button';
import { TicketPicker } from '../../../../../components/event/ticket-picker';
import { EventImage } from '../../../../../components/event-image';
import { Link } from '../../../../../i18n/navigation';
import { eventStructuredData, toScriptJson } from '../../../../../lib/event-structured-data';
import {
  getAvailability,
  getPublicEvent,
  toPageContent,
  toAddOnRows,
  toSections,
  type EventWording,
} from '../../../../../lib/public-events';
import { siteShareImage } from '../../../../../lib/share-image';
import { SITE_NAME, siteOpenGraph, siteUrl } from '../../../../../lib/site';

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

/** The page's messages and language, read once for each part that writes something. */
async function wording(): Promise<EventWording> {
  const [t, language] = await Promise.all([getTranslations('event'), getLocale()]);

  return { t, language };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const event = slug === BUILD_CHECK_SLUG ? null : await getPublicEvent(slug);
  const { t, language } = await wording();

  if (!event) {
    return { title: t('notFound') };
  }

  const city = event.place
    ? language === 'ne'
      ? event.place.nameNe
      : event.place.name
    : event.city;
  const day = new Intl.DateTimeFormat(language === 'ne' ? 'ne-NP' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: event.timezone,
  }).format(new Date(event.startsAt));
  // "Dhun Nights: Kathmandu · 20 Mar 2027 · Lalitpur", which is how a buyer searches for it.
  const title = [event.name, day, city].filter(Boolean).join(' · ');
  // openGraph and twitter titles do not go through `title.template`, so they carry the
  // brand themselves or a shared card reads as a bare event name.
  const shareTitle = `${event.name} · ${SITE_NAME}`;
  const description =
    event.summary || t('fallbackDescription', { name: event.name, organiser: event.organiserName });
  // An event with no cover shares the home page's card rather than no picture at all.
  const images = event.coverImageUrl ? [event.coverImageUrl] : [siteShareImage(language)];
  const address = language === 'en' ? `/e/${slug}` : `/${language}/e/${slug}`;

  return {
    title,
    description,
    // Each language's page names the other, so a search engine offers the buyer theirs.
    alternates: {
      canonical: address,
      languages: { en: `/e/${slug}`, ne: `/ne/e/${slug}`, 'x-default': `/e/${slug}` },
    },
    // Its own `openGraph` replaces the layout's, so the site's name and language come in here.
    openGraph: { ...siteOpenGraph(language), title: shareTitle, description, url: address, images },
    twitter: {
      card: 'summary_large_image',
      title: shareTitle,
      description,
      images,
    },
  };
}

export type LiveTicketsProps = { event: PublicEvent };

async function LiveTickets({ event }: LiveTicketsProps) {
  const { slug, timezone: timeZone } = event;
  const [availability, words] = await Promise.all([getAvailability(slug), wording()]);
  const { t } = words;

  if (!availability) {
    return <LoadError body={t('unavailableBody')} title={t('unavailableTitle')} />;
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
        <EmptyState icon={CircleXmark} title={t('cancelledTitle')}>
          {t('cancelledBody')}
        </EmptyState>
      </>
    );
  }

  if (availability.categories.length === 0) {
    return (
      <>
        {/* An event with nothing on sale yet is still an event, as the cancelled branch is. */}
        {structuredData}
        <EmptyState icon={Ticket} title={t('noTicketsTitle')}>
          {t('noTicketsBody')}
        </EmptyState>
      </>
    );
  }

  return (
    <>
      {structuredData}
      {availability.saleStatus === 'ENDED' && (
        <Paragraph className="text-muted">{t('ended')}</Paragraph>
      )}
      <TicketPicker
        addOnRows={toAddOnRows(availability, timeZone, words)}
        addOns={availability.addOns}
        eventSlug={slug}
        fromPrice={availability.fromPrice}
        sections={toSections(availability, timeZone, words)}
        tickets={availability.categories.flatMap(({ tickets }) => tickets)}
      />
    </>
  );
}

function TicketsSkeleton() {
  const t = useTranslations('event');

  return (
    <div
      aria-busy="true"
      aria-label={t('loadingTickets')}
      className="flex flex-col gap-3"
      role="status"
    >
      <Skeleton className="h-4 w-24 rounded-md" />
      {/* The panel's rows: a name and a price over its stepper. */}
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-start justify-between gap-4 py-2">
          <Skeleton className="h-5 w-2/5 rounded-md" />
          <div className="flex flex-col items-end gap-2">
            <Skeleton className="h-5 w-16 rounded-md" />
            <Skeleton className="h-9 w-28 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default async function PublicEventPage({ params }: Props) {
  const { slug } = await params;
  const event = slug === BUILD_CHECK_SLUG ? null : await getPublicEvent(slug);

  if (!event) {
    notFound();
  }

  const words = await wording();
  const { t } = words;
  const content = toPageContent(event, words);

  return (
    <main className="w-full pb-12">
      <EventPage
        Image={EventImage}
        actions={<ShareButton eventName={event.name} />}
        brand={event.brandColor}
        content={content}
        labels={{
          tickets: t('tickets'),
          about: t('about'),
          aboutRegion: t('aboutRegion'),
          location: t('location'),
          byline: t('byline', { organiser: event.organiserName }),
          directions: t('directions'),
        }}
        more={
          <>
            <EventLinks event={event} language={words.language} />
            <Suspense fallback={null}>
              <OrganiserCard event={event} />
            </Suspense>
            {/* Storefront only, so the dashboard's preview doesn't offer it. Decision 265. */}
            <aside
              aria-label={t('helpRegion')}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
            >
              <Paragraph size="sm" className="text-muted">
                {t('helpTitle')}
              </Paragraph>
              <Link
                className={buttonVariants({ variant: 'tertiary', size: 'sm' })}
                href={`/e/${slug}/help`}
              >
                <CircleQuestion aria-hidden />
                {t('report')}
              </Link>
            </aside>
          </>
        }
        tickets={
          <Suspense fallback={<TicketsSkeleton />}>
            <LiveTickets event={event} />
          </Suspense>
        }
        ticketsNote={t('ticketsNote')}
        venueActions={
          content.address && (
            <CopyButton
              copiedLabel={t('copied')}
              label={t('copyAddress')}
              text={[content.venue, content.address].join(', ')}
            />
          )
        }
      />
    </main>
  );
}
