import { Calendar } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import type { PublicEventQuery } from '@mela/api-client';
import { languageOf, type BrandColorId, type PublicEventCard } from '@mela/contracts';
import { artworkGradient, EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';

import { tryEvents } from '../../lib/discovery';
import { listStructuredData, StructuredData } from '../../lib/discovery-structured-data';

import { DiscoverySection, EventList, EventListSkeleton, type EventListLayout } from './event-list';
import { LoadError } from './load-error';

/** A profile shows every listed date still to come, which for one city or artist is a page. */
const PROFILE_LIMIT = 48;

export type ProfileHeaderProps = {
  /** What this is: "City", a country, "Artist". */
  eyebrow: string;
  title: string;
  /** A line on what it is: an organiser's own words. Never a count, which the list below shows. */
  lead?: string;
  /** Seeds the glow's colour, so each page has its own and keeps it. */
  seed: string;
  /** An organiser's colour, which fills the glow in place of the seeded one. */
  brand?: BrandColorId;
  /** A logo or picture beside the name. */
  media?: ReactNode;
  children?: ReactNode;
};

/**
 * The page's name over a soft glow in its own colour, as an event page has (decision 790): only as
 * tall as its words, with no hard-edged band.
 */
export function ProfileHeader(props: ProfileHeaderProps) {
  const { eyebrow, title, lead, seed, brand, media, children } = props;
  const fade = '[mask-image:linear-gradient(to_bottom,black,transparent)]';

  return (
    <header
      className="relative isolate overflow-hidden border-b border-separator"
      data-brand={brand}
    >
      {brand ? (
        <div
          aria-hidden
          className={`brand-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] opacity-40 ${fade}`}
        />
      ) : (
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] opacity-30 blur-[64px] ${fade}`}
          style={{ backgroundImage: artworkGradient(seed) }}
        />
      )}
      <div className="mx-auto flex w-full max-w-site items-center gap-5 px-4 py-10 sm:px-8 sm:py-14">
        {media}
        <div className="flex min-w-0 flex-col gap-2">
          <Paragraph size="sm" className="font-semibold tracking-[0.14em] text-muted uppercase">
            {eyebrow}
          </Paragraph>
          <Heading level={1} className="text-4xl leading-none text-balance break-words sm:text-6xl">
            {title}
          </Heading>
          {lead && (
            <Paragraph className="max-w-2xl text-lg text-pretty text-muted">{lead}</Paragraph>
          )}
          {children}
        </div>
      </div>
    </header>
  );
}

export type ProfileEventsProps = {
  title: string;
  query: PublicEventQuery;
  /** The page's own structured data, which needs its events. */
  structuredData?: (events: PublicEventCard[]) => unknown;
  /** Says what to do when there is nothing, in place of the general line. */
  empty?: { title: string; body: string; action?: ReactNode };
  /** Draws the events another way than as cards, such as an artist's dated list. */
  render?: (events: PublicEventCard[]) => ReactNode;
  /** `beside` where the page puts a side column next to the cards. */
  layout?: EventListLayout;
};

async function ProfileEventList(props: ProfileEventsProps) {
  const { title, query, structuredData, empty, render, layout } = props;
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
        <EmptyState
          action={empty?.action}
          icon={Calendar}
          size="lg"
          title={empty?.title ?? t('noUpcoming')}
        >
          {empty?.body ?? t('noUpcomingBody')}
        </EmptyState>
      ) : (
        (render?.(items) ?? (
          <EventList events={items} label={title} language={language} layout={layout} />
        ))
      )}
    </>
  );
}

/** The page's events under a heading, streamed, with the same boxes while they load. */
export function ProfileEvents(props: ProfileEventsProps) {
  const t = useTranslations('discovery');

  return (
    <DiscoverySection title={props.title}>
      <Suspense
        fallback={<EventListSkeleton count={3} label={t('loading')} layout={props.layout} />}
      >
        <ProfileEventList {...props} />
      </Suspense>
    </DiscoverySection>
  );
}
