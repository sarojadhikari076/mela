import { Heading, Paragraph, Skeleton } from '@heroui/react';
import type { Language, PublicEventCard } from '@mela/contracts';
import type { ReactNode } from 'react';

import { EventCard } from './event-card';

/**
 * A shelf scrolls sideways on a phone, a card and a bit showing so it reads as more to swipe, and
 * becomes a grid from `sm` up. A grid is a grid everywhere. Both are lists of the same cards.
 * `scroll-px-4` is what keeps a snapped card on the page's gutter: without it the first card
 * snaps to the screen's edge, out of line with the heading above it. A grid beside a side
 * column, as an organiser's about is, takes a column fewer, so a card keeps a venue's name whole.
 */
const LAYOUT = {
  shelf:
    'relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-8 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 xl:grid-cols-4',
  grid: 'grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
  beside: 'grid gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3',
} as const;

export type EventListLayout = keyof typeof LAYOUT;

const ITEM = { shelf: 'w-[80%] shrink-0 snap-start sm:w-auto', grid: '', beside: '' } as const;

/**
 * A shelf is one row from a laptop up and two on a tablet (decision 787): every card on a phone,
 * where it scrolls, four on a tablet, three on a laptop and four on a wide screen.
 */
function shelfItem(position: number): string {
  if (position >= 4) {
    return 'sm:hidden';
  }

  return position === 3 ? 'lg:hidden xl:block' : '';
}

export type EventListProps = {
  events: PublicEventCard[];
  language: Language;
  layout?: keyof typeof LAYOUT;
  label: string;
  /**
   * How many cards load their pictures at once, for a list the page opens on: a phone sees the
   * first, a wide screen the first row of four.
   */
  eager?: number;
};

export function EventList({ events, language, layout = 'grid', label, eager = 0 }: EventListProps) {
  return (
    <ul aria-label={label} className={LAYOUT[layout]}>
      {events.map((event, position) => (
        <EventCard
          key={event.id}
          className={`${ITEM[layout]} ${layout === 'shelf' ? shelfItem(position) : ''}`}
          event={event}
          isEager={position < eager}
          language={language}
          position={position}
        />
      ))}
    </ul>
  );
}

export type EventListSkeletonProps = {
  label: string;
  layout?: keyof typeof LAYOUT;
  count?: number;
};

/** The same boxes as the cards, so nothing moves when they arrive. */
export function EventListSkeleton({ label, layout = 'grid', count = 3 }: EventListSkeletonProps) {
  return (
    <div aria-busy="true" aria-label={label} className={LAYOUT[layout]} role="status">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`flex flex-col gap-3 ${ITEM[layout]}`}>
          <Skeleton className="aspect-3/2 rounded-lg" />
          <Skeleton className="h-4 w-1/3 rounded-md" />
          <Skeleton className="h-5 w-3/4 rounded-md" />
          <Skeleton className="h-4 w-1/2 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export type SectionProps = {
  title: string;
  lead?: string;
  action?: ReactNode;
  children: ReactNode;
};

/** A titled block of the home page or a profile, with an optional "See all" at its end. */
export function DiscoverySection({ title, lead, action, children }: SectionProps) {
  return (
    <section aria-label={title} className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Heading level={2} className="text-xl">
            {title}
          </Heading>
          {lead && (
            <Paragraph size="sm" className="text-pretty text-muted">
              {lead}
            </Paragraph>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
