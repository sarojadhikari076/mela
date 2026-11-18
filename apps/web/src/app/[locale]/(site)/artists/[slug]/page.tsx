import { languageOf } from '@mela/contracts';
import type { Metadata, Route } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { ProfileEvents, ProfileHeader } from '../../../../../components/discovery/profile';
import { TourList } from '../../../../../components/discovery/tour-list';
import { getArtist } from '../../../../../lib/discovery';
import { artistStructuredData } from '../../../../../lib/discovery-structured-data';
import { pageAddresses } from '../../../../../lib/page-alternates';

const BUILD_CHECK_SLUG = '__build-check__';

type Props = PageProps<'/[locale]/artists/[slug]'>;

export const instant = false;

export function generateStaticParams() {
  return [{ slug: BUILD_CHECK_SLUG }];
}

async function artistOf(params: Props['params']) {
  const { slug, locale } = await params;

  return { slug, locale, artist: slug === BUILD_CHECK_SLUG ? null : await getArtist(slug) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { artist, locale } = await artistOf(params);
  const t = await getTranslations({ locale: languageOf(locale), namespace: 'discovery' });

  if (!artist) {
    return { title: t('artistNotFound') };
  }

  return {
    title: artist.name,
    description: t('artistDescription', { artist: artist.name }),
    ...pageAddresses(`/artists/${artist.slug}`, locale),
  };
}

/**
 * An artist's dates at home and abroad, across every organiser who books them (doc 12, Phase 7).
 * A merged artist answers as the one it became, so its old address moves there for good.
 */
export default async function ArtistPage({ params }: Props) {
  const { artist, slug, locale } = await artistOf(params);

  if (!artist) {
    notFound();
  }

  const language = languageOf(locale);

  if (artist.slug !== slug) {
    const prefix = language === 'en' ? '' : `/${language}`;

    permanentRedirect(`${prefix}/artists/${artist.slug}` as Route);
  }

  const t = await getTranslations('discovery');

  return (
    <main className="flex w-full flex-1 flex-col">
      <ProfileHeader eyebrow={t('kinds.artist')} seed={artist.slug} title={artist.name} />
      <div className="mx-auto flex w-full max-w-site flex-col gap-8 px-4 py-10 sm:px-8 sm:py-14">
        <ProfileEvents
          query={{ artist: artist.slug }}
          render={(events) => (
            <TourList events={events} label={t('artistDates')} language={language} />
          )}
          structuredData={(events) => artistStructuredData(artist, events, language)}
          title={t('artistDates')}
        />
      </div>
    </main>
  );
}
