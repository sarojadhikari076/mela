import { buttonVariants, Heading, Paragraph, Skeleton } from '@heroui/react';
import type { Language, PublicEventCard } from '@mela/contracts';
import { formatEventDay } from '@mela/i18n';
import { artworkGradient } from '@mela/ui';
import type { Metadata } from 'next';
import Image from 'next/image';
import { connection } from 'next/server';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { AppLink } from '../../components/app-link';
import { CategoryTiles, CityTiles } from '../../components/discovery/browse-tiles';
import { EventListSkeleton } from '../../components/discovery/event-list';
import {
  AbroadShelf,
  FeaturedShelf,
  OnSaleShelf,
  ThisWeekShelf,
} from '../../components/discovery/home-sections';
import { HeroSection } from '../../components/hero-section';
import { Link } from '../../i18n/navigation';
import { getEvents } from '../../lib/discovery';
import { pageAddresses } from '../../lib/page-alternates';

type EventDayArgs = Pick<PublicEventCard, 'startsAt' | 'timezone'> & { language: Language };

/** The day it starts, with Nepal's date beside it for an event there (decision 439). */
function eventDay({ startsAt, timezone: timeZone, language }: EventDayArgs): string {
  return formatEventDay(startsAt, { timeZone, language });
}

/** Each language's home names itself as canonical, so `/ne` is no longer folded into `/`. */
export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;

  return pageAddresses('/', locale);
}

/**
 * The poster beside the hero: staff's first choice, or the soonest event (decision 528). Made on
 * request: read while the build prerenders, with no API, it would cache an empty shelf.
 */
async function leadEvent(): Promise<PublicEventCard | undefined> {
  await connection();

  const { items } = await getEvents({ featured: 'true', limit: 1 });

  return items[0];
}

/**
 * The soonest event, as a poster beside the hero's words. Doc 04 says the artwork brings the
 * colour on buyer pages, so the right-hand side of the front door is a real event rather than an
 * illustration: it is the strongest thing the site has to show, and it is somewhere to click.
 *
 * Streamed inside Suspense, like the list below, so the hero's words still prerender.
 */
async function FeaturedEvent() {
  await connection();

  const event = await leadEvent();

  if (!event) {
    return null;
  }

  const [t, language] = await Promise.all([getTranslations('home'), getLocale()]);
  const { id, slug, name, venueName, coverImageUrl, place } = event;
  // The city's own name in the page's language, when Mela knows the city.
  const city = place ? (language === 'ne' ? place.nameNe : place.name) : event.city;

  return (
    <AppLink
      className="group lift press block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-focus"
      href={`/e/${slug}`}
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
          {t('nextUp')}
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
            {eventDay({ ...event, language })} · {venueName}, {city}
          </Paragraph>
        </div>
      </article>
    </AppLink>
  );
}

function FeaturedSkeleton() {
  const t = useTranslations('home');

  return <Skeleton aria-label={t('loadingNext')} className="aspect-4/5 rounded-xl" />;
}

/** The featured shelf leaves out the event already on the poster. */
async function Featured() {
  const lead = await leadEvent();

  return <FeaturedShelf skip={lead ? [lead] : []} />;
}

function ShelfSkeleton() {
  const t = useTranslations('discovery');

  return <EventListSkeleton label={t('loading')} layout="shelf" />;
}

export default function HomePage() {
  const t = useTranslations('home');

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
            {t('title')}
          </Heading>
          <Paragraph className="max-w-xl text-xl text-pretty text-muted">{t('lead')}</Paragraph>
        </div>
        <Suspense fallback={<FeaturedSkeleton />}>
          <FeaturedEvent />
        </Suspense>
      </HeroSection>
      <div className="mx-auto flex w-full max-w-site flex-1 flex-col gap-12 px-4 py-12 sm:px-8 sm:py-16">
        {/* Each shelf streams on its own, and one with nothing in it leaves the page. */}
        <Suspense fallback={<ShelfSkeleton />}>
          <Featured />
        </Suspense>
        <Suspense fallback={<ShelfSkeleton />}>
          <ThisWeekShelf />
        </Suspense>
        <Suspense fallback={null}>
          <CityTiles />
        </Suspense>
        <CategoryTiles />
        <Suspense fallback={<ShelfSkeleton />}>
          <AbroadShelf />
        </Suspense>
        <Suspense fallback={<ShelfSkeleton />}>
          <OnSaleShelf />
        </Suspense>
        <aside
          aria-label={t('forOrganisers')}
          className="reveal flex flex-col items-start justify-between gap-4 rounded-xl border border-separator p-6 sm:flex-row sm:items-center sm:p-8"
        >
          <div className="flex flex-col gap-1">
            <Paragraph className="text-lg font-semibold">{t('organiserTitle')}</Paragraph>
            <Paragraph className="text-pretty text-muted">{t('organiserBody')}</Paragraph>
          </div>
          <Link className={buttonVariants({ variant: 'tertiary' })} href="/organisers">
            {t('organiserAction')}
          </Link>
        </aside>
      </div>
    </main>
  );
}
