import { buttonVariants } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import type { Metadata, Route } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { ProfileEvents, ProfileHeader } from '../../../../../components/discovery/profile';
import { Link } from '../../../../../i18n/navigation';
import { getVenue } from '../../../../../lib/discovery';
import { StructuredData, venueStructuredData } from '../../../../../lib/discovery-structured-data';
import { pageAddresses } from '../../../../../lib/page-alternates';

const BUILD_CHECK_SLUG = '__build-check__';

type Props = PageProps<'/[locale]/venues/[slug]'>;

export const instant = false;

export function generateStaticParams() {
  return [{ slug: BUILD_CHECK_SLUG }];
}

async function venueOf(params: Props['params']) {
  const { slug, locale } = await params;

  return { slug, locale, venue: slug === BUILD_CHECK_SLUG ? null : await getVenue(slug) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { venue, locale } = await venueOf(params);
  const t = await getTranslations({ locale: languageOf(locale), namespace: 'discovery' });

  if (!venue) {
    return { title: t('venueNotFound') };
  }

  const city = languageOf(locale) === 'ne' ? venue.place.nameNe : venue.place.name;

  return {
    title: `${venue.name}, ${city}`,
    description: t('venueDescription', { venue: venue.name, city }),
    ...pageAddresses(`/venues/${venue.slug}`, locale),
  };
}

/** What's on at one venue, and the way to the rest of its city. */
export default async function VenuePage({ params }: Props) {
  const { venue, slug, locale } = await venueOf(params);

  if (!venue) {
    notFound();
  }

  const language = languageOf(locale);

  if (venue.slug !== slug) {
    const prefix = language === 'en' ? '' : `/${language}`;

    permanentRedirect(`${prefix}/venues/${venue.slug}` as Route);
  }

  const t = await getTranslations('discovery');
  const city = language === 'ne' ? venue.place.nameNe : venue.place.name;

  return (
    <main className="flex w-full flex-1 flex-col">
      <StructuredData data={venueStructuredData(venue, language)} />
      <ProfileHeader
        eyebrow={t('kinds.venue')}
        lead={[venue.address, city].filter(Boolean).join(', ')}
        seed={venue.slug}
        title={venue.name}
      />
      <div className="mx-auto flex w-full max-w-site flex-col gap-8 px-4 py-10 sm:px-8 sm:py-14">
        <ProfileEvents query={{ venue: venue.slug }} title={t('venueEvents')} />
        <Link
          className={buttonVariants({ variant: 'secondary', className: 'self-start' })}
          href={`/cities/${venue.place.slug}`}
        >
          {t('moreIn', { city })}
        </Link>
      </div>
    </main>
  );
}
