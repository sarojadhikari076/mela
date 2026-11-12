import { chipVariants, Heading } from '@heroui/react';
import type { Language, PublicEvent } from '@mela/contracts';
import { getTranslations } from 'next-intl/server';

import { Link } from '../../i18n/navigation';

export type EventLinksProps = { event: PublicEvent; language: Language };

/**
 * Where to go from an event: its lineup, each to the artist's other dates, then its venue, its city
 * and its organiser. Storefront only, like the help box below it, so the dashboard's preview of an
 * event that isn't placed yet has nothing to link to. Nothing shows for an event with none of them.
 */
export async function EventLinks({ event, language }: EventLinksProps) {
  const t = await getTranslations('discovery');
  const chip = chipVariants({ size: 'lg', variant: 'secondary' });
  const linkClass = `${chip.base()} min-h-9 outline-none focus-visible:ring-2 focus-visible:ring-focus`;
  const { lineup, venue, place } = event;
  const city = place && (language === 'ne' ? place.nameNe : place.name);
  const places = [
    venue && { href: `/venues/${venue.slug}`, label: t('at', { venue: venue.name }) },
    place && city && { href: `/cities/${place.slug}`, label: t('moreIn', { city }) },
    {
      href: `/o/${event.organiserSlug}`,
      label: t('moreFrom', { organiser: event.organiserName }),
    },
  ].filter((link) => Boolean(link)) as { href: string; label: string }[];

  return (
    <nav
      aria-label={t('lineup')}
      className="mx-auto flex w-full max-w-site flex-col gap-4 px-4 pb-10 sm:px-8"
    >
      {lineup.length > 0 && (
        <>
          <Heading level={2} className="text-xl">
            {t('lineup')}
          </Heading>
          <ul className="flex flex-wrap gap-2">
            {lineup.map(({ slug, name }) => (
              <li key={slug}>
                <Link className={linkClass} href={`/artists/${slug}`}>
                  <span className={chip.label()}>{name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <ul className="flex flex-wrap gap-x-6 gap-y-2">
        {places.map(({ href, label }) => (
          <li key={href}>
            <Link
              className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
              href={href}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
