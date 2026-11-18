import { Calendar } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import type { PublicEventQuery } from '@mela/api-client';
import { languageOf, type PublicEventCard } from '@mela/contracts';
import { artworkGradient, EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';

import { tryEvents } from '../../lib/discovery';
import { listStructuredData, StructuredData } from '../../lib/discovery-structured-data';

import { DiscoverySection, EventList, EventListSkeleton } from './event-list';
import { LoadError } from './load-error';

/** A profile shows every listed date still to come, which for one city or artist is a page. */
const PROFILE_LIMIT = 48;

export type ProfileHeaderProps = {
  /** What this is: "City", a country, "Venue". */
  eyebrow: string;
  title: string;
  lead: string;
  /** Seeds the banner's colour, so each page has its own and keeps it. */
  seed: string;
  children?: ReactNode;
};

/** A banner in the page's own colour, its name, and a line on what is coming up. */
export function ProfileHeader({ eyebrow, title, lead, seed, children }: ProfileHeaderProps) {
  return (
    <header
      className="relative overflow-hidden text-white"
      style={{ backgroundImage: artworkGradient(seed) }}
    >
      <div className="mx-auto flex w-full max-w-site flex-col gap-3 px-4 pt-14 pb-10 sm:px-8 sm:pt-20 sm:pb-14">
        <Paragraph size="sm" className="font-semibold tracking-[0.14em] text-white/80 uppercase">
          {eyebrow}
        </Paragraph>
        <Heading level={1} className="text-4xl leading-none text-balance text-inherit sm:text-6xl">
          {title}
        </Heading>
        <Paragraph className="text-lg text-white/85">{lead}</Paragraph>
        {children}
      </div>
    </header>
  );
}

export type ProfileEventsProps = {
  title: string;
  query: PublicEventQuery;
  /** The page's own structured data, which needs its events. */
  structuredData?: (events: PublicEventCard[]) => unknown;
};

async function ProfileEventList({ title, query, structuredData }: ProfileEventsProps) {
  const [list, t, language] = await Promise.all([
    tryEvents({ ...query, limit: PROFILE_LIMIT }),
    getTranslations('discovery'),
    getLocale().then(languageOf),
  ]);

  if (list === null) {
    return <LoadError />;
  }

  const { items } = list;

  return (
    <>
      <StructuredData data={structuredData?.(items) ?? listStructuredData(items, language)} />
      {items.length === 0 ? (
        <EmptyState icon={Calendar} size="lg" title={t('noUpcoming')}>
          {t('noUpcomingBody')}
        </EmptyState>
      ) : (
        <EventList events={items} label={title} language={language} />
      )}
    </>
  );
}

/** The page's events under a heading, streamed, with the same boxes while they load. */
export function ProfileEvents(props: ProfileEventsProps) {
  const t = useTranslations('discovery');

  return (
    <DiscoverySection title={props.title}>
      <Suspense fallback={<EventListSkeleton count={3} label={t('loading')} />}>
        <ProfileEventList {...props} />
      </Suspense>
    </DiscoverySection>
  );
}
