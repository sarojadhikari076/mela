import { ChevronRight } from '@gravity-ui/icons';
import type { Language, PublicEventCard } from '@mela/contracts';
import { eventDay } from '@mela/i18n';
import { EventDateText } from '@mela/ui';

import { AppLink } from '../app-link';

import { priceOf } from './event-card';

export type TourListProps = { events: PublicEventCard[]; language: Language; label: string };

/**
 * An artist's dates as a tour list (decision 790), the way a buyer scans one: when, where, the
 * venue and the price on one row, two lines on a phone.
 */
export async function TourList({ events, language, label }: TourListProps) {
  const prices = await Promise.all(events.map(priceOf));

  return (
    <ul
      aria-label={label}
      className="flex flex-col divide-y divide-separator border-y border-separator"
    >
      {events.map((event, index) => {
        const { place } = event;
        const town = place ? (language === 'ne' ? place.nameNe : place.name) : event.city;

        return (
          <li key={event.id}>
            <AppLink
              className="group grid min-h-16 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-0.5 py-3 outline-none focus-visible:ring-2 focus-visible:ring-focus sm:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)_auto_auto]"
              href={`/e/${event.slug}`}
            >
              <span className="col-start-1 row-start-1 text-sm font-semibold sm:text-base">
                <EventDateText
                  date={eventDay(event.startsAt, { timeZone: event.timezone, language })}
                />
              </span>
              <span className="col-start-1 row-start-2 truncate text-sm text-muted sm:col-start-2 sm:row-start-1 sm:text-base sm:text-foreground">
                {town}
                <span className="sm:hidden"> · {event.venueName}</span>
              </span>
              <span className="truncate text-muted max-sm:hidden sm:col-start-3 sm:row-start-1">
                {event.venueName}
              </span>
              <span className="col-start-2 row-start-1 text-sm font-medium whitespace-nowrap tabular-nums sm:col-start-4">
                {prices[index]}
              </span>
              <ChevronRight
                aria-hidden
                className="col-start-3 row-span-2 row-start-1 size-4 text-muted transition-transform group-hover:translate-x-0.5 sm:col-start-5 sm:row-span-1 motion-reduce:transition-none"
              />
            </AppLink>
          </li>
        );
      })}
    </ul>
  );
}
