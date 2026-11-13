import { chipVariants, Paragraph } from '@heroui/react';
import type { Language, PublicEventCard } from '@mela/contracts';
import { eventDay, formatMoney } from '@mela/i18n';
import { arriveAfter, artworkGradient, EventDateText } from '@mela/ui';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

import { AppLink } from '../app-link';

export type EventCardProps = {
  event: PublicEventCard;
  position: number;
  language: Language;
  className?: string;
};

/** "Free", "From Rs 1,260.00", or nothing while it isn't priced or nothing is on sale. */
async function priceOf({ fromPrice }: PublicEventCard): Promise<string | null> {
  if (!fromPrice) {
    return null;
  }

  const t = await getTranslations('discovery');

  return fromPrice.amountMinor === 0
    ? t('freeEntry')
    : t('from', { price: formatMoney(fromPrice) });
}

/**
 * One event in any list: its artwork, its day (with Nepal's date beside it there, decision 439),
 * its name, where, and an all-in price worked out on the server (decision 523). The place is the
 * city's own name in the page's language when Mela knows the city.
 */
export async function EventCard({ event, position, language, className = '' }: EventCardProps) {
  const [t, price] = await Promise.all([getTranslations('discovery'), priceOf(event)]);
  const { slug, name, venueName, coverImageUrl, place, startsAt, timezone } = event;
  const town = place ? (language === 'ne' ? place.nameNe : place.name) : event.city;
  const chip = chipVariants({ size: 'sm', variant: 'secondary' });

  return (
    <li className={`arrive ${className}`} style={arriveAfter(Math.min(position, 8) * 60)}>
      <AppLink
        className="group lift press flex h-full flex-col gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus"
        href={`/e/${slug}`}
      >
        <div
          className="relative aspect-3/2 overflow-hidden rounded-lg"
          style={coverImageUrl ? undefined : { backgroundImage: artworkGradient(event.id) }}
        >
          {coverImageUrl && (
            <Image
              fill
              alt=""
              className="object-cover transition-transform duration-(--duration-base) ease-move group-hover:scale-[1.02] motion-reduce:transition-none"
              sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 80vw"
              src={coverImageUrl}
            />
          )}
          <span
            className={`${chip.base()} absolute top-3 left-3 bg-black/55 text-white backdrop-blur-sm`}
          >
            <span className={chip.label()}>{t(`categories.${event.category}`)}</span>
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <Paragraph size="sm" className="font-medium text-muted">
            <EventDateText date={eventDay(startsAt, { timeZone: timezone, language })} />
          </Paragraph>
          <Paragraph className="text-lg leading-snug font-semibold break-words group-hover:underline">
            {name}
          </Paragraph>
          <Paragraph size="sm" className="text-muted">
            {venueName}, {town}
          </Paragraph>
          {price && (
            <Paragraph size="sm" className="font-medium">
              {price}
            </Paragraph>
          )}
        </div>
      </AppLink>
    </li>
  );
}
