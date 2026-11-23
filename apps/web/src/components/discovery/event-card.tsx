import { Paragraph } from '@heroui/react';
import { cardPrice } from '@mela/buyer-core';
import type { Language, PublicEventCard } from '@mela/contracts';
import { eventDay, formatMoney } from '@mela/i18n';
import { arriveAfter, EventDateText, PosterFallback } from '@mela/ui';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

import { AppLink } from '../app-link';

export type EventCardProps = {
  event: PublicEventCard;
  position: number;
  language: Language;
  className?: string;
  /** On a card the page opens with in view, so its picture isn't left until last (doc 11's LCP). */
  isEager?: boolean;
};

/** The card's price line, in the page's language, or nothing while nothing is on sale. */
export async function priceOf(event: PublicEventCard): Promise<string | null> {
  const price = cardPrice(event);

  if (!price) {
    return null;
  }

  const t = await getTranslations('discovery');

  return price.key === 'free' ? t('free') : t(price.key, { price: formatMoney(price.price) });
}

/**
 * One event in any list: its artwork, its day (with Nepal's date beside it there, decision 439),
 * its name, where, and an all-in price worked out on the server (decision 523). The place is the
 * city's own name in the page's language when Mela knows the city.
 */
export async function EventCard({
  event,
  position,
  language,
  className = '',
  isEager = false,
}: EventCardProps) {
  const price = await priceOf(event);
  const { slug, name, venueName, coverImageUrl, place, startsAt, timezone } = event;
  const town = place ? (language === 'ne' ? place.nameNe : place.name) : event.city;

  return (
    <li className={`arrive ${className}`} style={arriveAfter(Math.min(position, 8) * 60)}>
      <AppLink
        className="group lift press flex h-full flex-col gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus"
        href={`/e/${slug}`}
      >
        {/* The category is a filter, not a fact on the card, so nothing sits on the picture. */}
        <div className="relative aspect-16/10 overflow-hidden rounded-lg sm:aspect-3/2">
          {coverImageUrl ? (
            <Image
              fill
              alt=""
              className="object-cover transition-transform duration-(--duration-base) ease-move group-hover:scale-[1.02] motion-reduce:transition-none"
              loading={isEager ? 'eager' : 'lazy'}
              sizes="(min-width: 1200px) 280px, (min-width: 840px) 30vw, (min-width: 600px) 45vw, 80vw"
              src={coverImageUrl}
            />
          ) : (
            <PosterFallback id={event.id} name={name} />
          )}
        </div>
        <div className="flex flex-col gap-0.5">
          <Paragraph size="sm" className="font-medium text-muted">
            <EventDateText date={eventDay(startsAt, { timeZone: timezone, language })} />
          </Paragraph>
          <Paragraph className="line-clamp-2 text-lg leading-snug font-semibold break-words group-hover:underline">
            {name}
          </Paragraph>
          <Paragraph size="sm" className="truncate text-muted">
            {venueName} · {town}
          </Paragraph>
          {price && (
            <Paragraph size="sm" className="font-medium tabular-nums">
              {price}
            </Paragraph>
          )}
        </div>
      </AppLink>
    </li>
  );
}
