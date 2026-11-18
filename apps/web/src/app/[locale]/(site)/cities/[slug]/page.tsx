import { buttonVariants } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { NearbyCities } from '../../../../../components/discovery/browse-links';
import { ProfileEvents, ProfileHeader } from '../../../../../components/discovery/profile';
import { Link } from '../../../../../i18n/navigation';
import { getCity } from '../../../../../lib/discovery';
import { pageAddresses } from '../../../../../lib/page-alternates';

/** As on the event page: one path for the build to check, real cities on their first visit. */
const BUILD_CHECK_SLUG = '__build-check__';

type Props = PageProps<'/[locale]/cities/[slug]'>;

export const instant = false;

export function generateStaticParams() {
  return [{ slug: BUILD_CHECK_SLUG }];
}

async function cityOf(params: Props['params']) {
  const { slug, locale } = await params;
  const city = slug === BUILD_CHECK_SLUG ? null : await getCity(slug);
  const language = languageOf(locale);

  return { city, language, locale, name: city && (language === 'ne' ? city.nameNe : city.name) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city, locale, name } = await cityOf(params);
  const t = await getTranslations({ locale: languageOf(locale), namespace: 'discovery' });

  if (!city || !name) {
    return { title: t('cityNotFound') };
  }

  return {
    title: t('cityTitle', { city: name }),
    description: t('cityDescription', { city: name }),
    ...pageAddresses(`/cities/${city.slug}`, locale),
  };
}

/** Every listed event in a city, soonest first (decision 526), in its own language's name. */
export default async function CityPage({ params }: Props) {
  const { city, language, name } = await cityOf(params);

  if (!city || !name) {
    notFound();
  }

  const t = await getTranslations('discovery');
  const country = new Intl.DisplayNames(language === 'ne' ? 'ne' : 'en-GB', { type: 'region' });

  return (
    <main className="flex w-full flex-1 flex-col">
      <ProfileHeader
        eyebrow={t('kinds.city')}
        lead={country.of(city.countryCode)}
        seed={city.slug}
        title={name}
      />
      <div className="mx-auto flex w-full max-w-site flex-col gap-8 px-4 py-10 sm:px-8 sm:py-14">
        <ProfileEvents
          query={{ city: city.slug }}
          title={t('cityTitle', { city: name })}
          empty={{
            title: t('cityEmpty', { city: name }),
            body: t('cityEmptyBody'),
            action: <NearbyCities countryCode={city.countryCode} except={city.slug} />,
          }}
        />
        <Link
          className={buttonVariants({ variant: 'secondary', className: 'self-start' })}
          href={`/events?city=${city.slug}`}
        >
          {t('allIn')}
        </Link>
      </div>
    </main>
  );
}
