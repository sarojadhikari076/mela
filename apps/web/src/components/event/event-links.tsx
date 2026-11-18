import { ChevronRight } from '@gravity-ui/icons';
import { AvatarFallback, AvatarRoot, Heading } from '@heroui/react';
import type { Language, PublicEvent } from '@mela/contracts';
import { getTranslations } from 'next-intl/server';

import { Link } from '../../i18n/navigation';

export type EventLinksProps = { event: PublicEvent; language: Language };

/**
 * Where to go from an event: its lineup, each to the artist's other dates, then its venue's and its
 * city's other events. Storefront only, so the dashboard's preview of an event that isn't placed
 * yet has nothing to link to. Nothing shows for an event with none of them.
 */
export async function EventLinks({ event, language }: EventLinksProps) {
  const t = await getTranslations('discovery');
  const { lineup, venue, place } = event;
  const city = place && (language === 'ne' ? place.nameNe : place.name);
  const places = [
    venue && { href: `/venues/${venue.slug}`, label: t('at', { venue: venue.name }) },
    place && city && { href: `/cities/${place.slug}`, label: t('moreIn', { city }) },
  ].filter((link) => Boolean(link)) as { href: string; label: string }[];

  return (
    <>
      {lineup.length > 0 && (
        <nav aria-labelledby="lineup-heading" className="flex flex-col gap-3">
          <Heading className="text-xl" id="lineup-heading" level={2}>
            {t('lineup')}
          </Heading>
          <ul className="flex flex-col divide-y divide-separator border-y border-separator">
            {lineup.map(({ slug, name }) => (
              <li key={slug}>
                <Link
                  className="group flex min-h-14 items-center gap-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  href={`/artists/${slug}`}
                >
                  <AvatarRoot aria-hidden size="sm">
                    <AvatarFallback>{name.charAt(0).toUpperCase()}</AvatarFallback>
                  </AvatarRoot>
                  <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
                  <ChevronRight aria-hidden className="size-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {places.length > 0 && (
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {places.map(({ href, label }) => (
            <li key={href}>
              <Link
                className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline"
                href={href}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
