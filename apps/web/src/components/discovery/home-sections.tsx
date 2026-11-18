import { Calendar } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import type { PublicEventQuery } from '@mela/api-client';
import { languageOf, type PublicEventCard } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { connection } from 'next/server';
import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '../../i18n/navigation';
import { tryEvents } from '../../lib/discovery';
import { dateWindow, listingZone } from '../../lib/event-filters';

import { DiscoverySection, EventList } from './event-list';
import { LoadError } from './load-error';

/** A shelf holds a phone's swipe or two of cards, and a desktop's two rows. */
const SHELF_SIZE = 6;

type ShelfArgs = {
  title: string;
  lead?: string;
  query: PublicEventQuery;
  seeAll?: string;
  /** Shown when nothing is found. Without one the section leaves the page. */
  empty?: { title: string; body: string };
  /** Cards already shown higher up, left out so a page doesn't repeat itself. */
  skip?: string[];
};

async function Shelf({ title, lead, query, seeAll, empty, skip = [] }: ShelfArgs) {
  // Made on request, from the minute-long cache, as the home page always has been.
  await connection();

  const [list, t, language] = await Promise.all([
    tryEvents({ limit: SHELF_SIZE + skip.length, ...query }),
    getTranslations('discovery'),
    getLocale().then(languageOf),
  ]);
  const events = (list?.items ?? []).filter(({ id }) => !skip.includes(id)).slice(0, SHELF_SIZE);

  if (events.length === 0 && !empty) {
    return null;
  }

  // The shelf that would say "nothing on sale" says the truth instead: the API didn't answer.
  if (list === null) {
    return (
      <DiscoverySection title={title}>
        <LoadError />
      </DiscoverySection>
    );
  }

  return (
    <DiscoverySection
      lead={lead}
      title={title}
      action={
        seeAll &&
        events.length > 0 && (
          <Link className={buttonVariants({ variant: 'tertiary', size: 'sm' })} href={seeAll}>
            {t('seeAll')}
          </Link>
        )
      }
    >
      {events.length === 0 && empty ? (
        <EmptyState icon={Calendar} size="lg" title={empty.title}>
          {empty.body}
        </EmptyState>
      ) : (
        <EventList events={events} label={title} language={language} layout="shelf" />
      )}
    </DiscoverySection>
  );
}

/** What staff chose to lead with, or the soonest while they've chosen nothing (decision 528). */
export type FeaturedShelfProps = { skip: PublicEventCard[] };

export async function FeaturedShelf({ skip }: FeaturedShelfProps) {
  const t = await getTranslations('discovery');

  return (
    <Shelf query={{ featured: 'true' }} skip={skip.map(({ id }) => id)} title={t('featured')} />
  );
}

export async function ThisWeekShelf() {
  await connection();

  const [t, language] = await Promise.all([
    getTranslations('discovery'),
    getLocale().then(languageOf),
  ]);
  const { from, to } = dateWindow('week', new Date(), listingZone(language));

  return (
    <Shelf
      query={{ from: from.toISOString(), to: to.toISOString() }}
      seeAll="/events?when=week"
      title={t('thisWeek')}
    />
  );
}

export async function AbroadShelf() {
  const t = await getTranslations('discovery');

  return <Shelf lead={t('abroadLead')} query={{ abroad: 'true' }} title={t('abroad')} />;
}

export async function OnSaleShelf() {
  const [t, home] = await Promise.all([getTranslations('discovery'), getTranslations('home')]);

  return (
    <Shelf
      empty={{ title: home('nothingOnSale'), body: home('nothingOnSaleBody') }}
      query={{}}
      seeAll="/events"
      title={t('onSaleNow')}
    />
  );
}
