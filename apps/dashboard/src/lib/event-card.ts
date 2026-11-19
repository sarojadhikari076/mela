import type { EventView, Language, PoolView, TicketTypeView } from '@mela/contracts';
import { eventWhen, type EventDate } from '@mela/i18n';
import { STATUS_TONES, type StatusTone } from '@mela/ui';
import type { Route } from 'next';
import type { useTranslations } from 'next-intl';

import {
  capacityRows,
  describeCountdown,
  headlineCapacity,
  type CountdownWords,
  type SummaryWords,
} from './event-summary';
import { eventStatusChip, type EventLabelWords } from './labels/event-status';

type DetailWords = ReturnType<typeof useTranslations<'eventDetail'>>;

/**
 * Who the event is, for the card the breadcrumb opens on its pages (decision 892): on a pointer
 * as the crumb is hovered or focused, on touch as a sheet. Worked out on the server, so the card
 * is there the moment it opens and says what the overview says.
 */
export type EventCard = {
  id: string;
  name: string;
  coverImageUrl: string | null;
  /** The overview, which the card links to. */
  href: Route;
  chips: { label: string; tone: StatusTone }[];
  when: EventDate;
  place: string;
  /** Short facts in a list: sold of capacity, when sales end, when it starts. */
  facts: { label: string; value: string }[];
};

export type EventCardWords = {
  labels: EventLabelWords;
  summary: SummaryWords;
  countdown: CountdownWords;
  detail: DetailWords;
};

type EventCardArgs = {
  event: EventView;
  pools: PoolView[];
  tickets: TicketTypeView[];
  now: number;
  language: Language;
  words: EventCardWords;
};

/** When the first ticket on sale stops selling, if that is before the event starts. */
function salesEnd(event: EventView, tickets: TicketTypeView[], now: number): string | null {
  const ends = tickets
    .filter(({ salesState, salesEndsAt }) => salesState === 'ON_SALE' && salesEndsAt !== null)
    .map(({ salesEndsAt }) => Date.parse(salesEndsAt ?? ''))
    .filter((at) => at > now && at < Date.parse(event.startsAt))
    .sort((first, second) => first - second);

  return ends[0] === undefined ? null : new Date(ends[0]).toISOString();
}

/**
 * The card's contents. Sold comes from the same pool as the overview's figure, so the two never
 * disagree, and a draft shows no figure of nought (decision 746).
 */
export function eventCardFor({
  event,
  pools,
  tickets,
  now,
  language,
  words,
}: EventCardArgs): EventCard {
  const { labels, summary, countdown, detail } = words;
  const live = tickets.filter(({ status }) => status !== 'ARCHIVED');
  const chip = eventStatusChip(event, labels);
  const isListing = event.status === 'PUBLISHED' && !event.takedown && event.isListed;
  const headline =
    event.status === 'DRAFT'
      ? null
      : headlineCapacity(capacityRows(pools, live), pools.length > 0, summary('allTickets'));
  const ending = salesEnd(event, live, now);
  const starts = describeCountdown(event, now, countdown);

  return {
    id: event.id,
    name: event.name,
    coverImageUrl: event.coverImageUrl,
    href: `/events/${event.slug}` as Route,
    chips: [
      chip,
      ...(isListing
        ? [
            {
              label: labels(`listing.${event.discovery}`),
              tone: STATUS_TONES.listing[event.discovery],
            },
          ]
        : []),
    ],
    when: eventWhen(event.startsAt, { timeZone: event.timezone, language }),
    place: `${event.venueName}, ${event.city}`,
    facts: [
      ...(headline
        ? [
            {
              label: detail('kpis.sold'),
              value: detail('cardSold', { sold: headline.sold, capacity: headline.capacity }),
            },
          ]
        : []),
      ...(ending
        ? [
            {
              label: summary('salesEnd'),
              value: eventWhen(ending, { timeZone: event.timezone, language }).text,
            },
          ]
        : []),
      { label: starts.label, value: starts.value },
    ],
  };
}
