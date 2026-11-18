import { Calendar } from '@gravity-ui/icons';
import { buttonVariants, Heading, Paragraph } from '@heroui/react';
import { languageOf, type PublicEventCard } from '@mela/contracts';
import { eventDay } from '@mela/i18n';
import { EmptyState, EventDateText, PosterFallback } from '@mela/ui';
import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '../../i18n/navigation';
import { getHomeFeed } from '../../lib/home-feed-read';
import { AppLink } from '../app-link';

import { BrowseLinks } from './browse-links';
import { DiscoverySection, EventList } from './event-list';
import { LoadError } from './load-error';

type ShelfProps = {
  title: string;
  lead?: string;
  events: PublicEventCard[];
  seeAll?: string;
};

/** A titled shelf of the cards the feed gave it. The feed has already dropped short ones. */
async function Shelf({ title, lead, events, seeAll }: ShelfProps) {
  if (events.length === 0) {
    return null;
  }

  const [t, language] = await Promise.all([
    getTranslations('discovery'),
    getLocale().then(languageOf),
  ]);

  return (
    <DiscoverySection
      lead={lead}
      title={title}
      action={
        seeAll && (
          <Link className={buttonVariants({ variant: 'tertiary', size: 'sm' })} href={seeAll}>
            {t('seeAll')}
          </Link>
        )
      }
    >
      <EventList events={events} label={title} language={language} layout="shelf" />
    </DiscoverySection>
  );
}

/** The poster beside the hero: staff's pick, labelled Featured, or else the soonest, Next up. */
export async function HeroPoster() {
  const language = await getLocale().then(languageOf);
  const [feed, t] = await Promise.all([getHomeFeed(language), getTranslations('home')]);

  if (!feed?.hero) {
    return null;
  }

  const { event, label } = feed.hero;
  const { slug, name, venueName, coverImageUrl, place } = event;
  // The city's own name in the page's language, when Mela knows the city.
  const city = place ? (language === 'ne' ? place.nameNe : place.name) : event.city;

  return (
    <AppLink
      className="group lift press block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-focus"
      href={`/e/${slug}`}
    >
      <article className="relative aspect-3/2 overflow-hidden rounded-xl border border-separator sm:aspect-2/1 lg:aspect-4/5">
        {coverImageUrl ? (
          <Image
            fill
            preload
            alt=""
            className="object-cover transition-transform duration-(--duration-slow) ease-move group-hover:scale-[1.03] motion-reduce:transition-none"
            sizes="(min-width: 1024px) 420px, (min-width: 640px) 60vw, 100vw"
            src={coverImageUrl}
          />
        ) : (
          <PosterFallback id={event.id} name="" />
        )}
        <Paragraph
          size="xs"
          className="absolute top-4 left-4 rounded-full bg-black/55 px-3 py-1 font-semibold tracking-[0.14em] text-white uppercase backdrop-blur-sm"
        >
          {t(label)}
        </Paragraph>
        {/* The scrim stays dark in both themes, so the type on it is always white on dark. */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-linear-to-t from-black/90 via-black/55 to-transparent p-5 pt-20 text-white">
          <Heading level={2} className="text-2xl leading-[1.05] wrap-break-word text-inherit">
            {name}
          </Heading>
          <Paragraph size="sm" className="text-white/80">
            <EventDateText
              date={eventDay(event.startsAt, { timeZone: event.timezone, language })}
            />{' '}
            · {venueName}, {city}
          </Paragraph>
        </div>
      </article>
    </AppLink>
  );
}

/**
 * Everything under the hero, from one feed with no repeats (decision 787): this week, staff's
 * picks, ways to browse, Nepali events abroad, then the rest. Says so when the API can't answer,
 * and when nothing is on sale at all.
 */
export async function HomeShelves() {
  const language = await getLocale().then(languageOf);
  const [feed, t, home] = await Promise.all([
    getHomeFeed(language),
    getTranslations('discovery'),
    getTranslations('home'),
  ]);

  if (feed === null) {
    return <LoadError />;
  }

  if (!feed.hero) {
    return (
      <EmptyState
        action={
          <Link className={buttonVariants({ variant: 'secondary' })} href="/organisers">
            {home('organiserAction')}
          </Link>
        }
        icon={Calendar}
        size="lg"
        title={home('nothingOnSale')}
      >
        {home('nothingOnSaleBody')}
      </EmptyState>
    );
  }

  const shown = [
    feed.hero.event,
    ...feed.thisWeek,
    ...feed.featured,
    ...feed.abroad,
    ...feed.comingUp,
  ];

  return (
    <>
      <Shelf events={feed.thisWeek} seeAll="/events?when=week" title={t('thisWeek')} />
      <Shelf events={feed.featured} title={t('featured')} />
      <BrowseLinks events={shown} />
      <Shelf events={feed.abroad} lead={t('abroadLead')} title={t('abroad')} />
      <Shelf events={feed.comingUp} seeAll="/events" title={t('comingUp')} />
    </>
  );
}
