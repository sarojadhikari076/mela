import { ArrowUpRightFromSquare } from '@gravity-ui/icons';
import { Heading, Paragraph } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { OrganiserAvatar } from '../../../../../components/discovery/organiser-avatar';
import { ProfileEvents, ProfileHeader } from '../../../../../components/discovery/profile';
import { getOrganizer } from '../../../../../lib/discovery';
import {
  organizerStructuredData,
  StructuredData,
} from '../../../../../lib/discovery-structured-data';
import { pageAddresses } from '../../../../../lib/page-alternates';

const BUILD_CHECK_SLUG = '__build-check__';

type Props = PageProps<'/[locale]/o/[slug]'>;

export const instant = false;

export function generateStaticParams() {
  return [{ slug: BUILD_CHECK_SLUG }];
}

async function organizerOf(params: Props['params']) {
  const { slug, locale } = await params;

  return { locale, organizer: slug === BUILD_CHECK_SLUG ? null : await getOrganizer(slug) };
}

/** A link named by its site, "instagram.com", rather than the whole address. */
const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { organizer, locale } = await organizerOf(params);
  const t = await getTranslations({ locale: languageOf(locale), namespace: 'discovery' });

  if (!organizer) {
    return { title: t('organiserNotFound') };
  }

  return {
    title: organizer.name,
    description: organizer.about || t('organiserDescription', { organiser: organizer.name }),
    ...pageAddresses(`/o/${organizer.slug}`, locale),
  };
}

/**
 * An organiser's own page (decision 526): who they are in their words, where else to find them,
 * and everything they have listed. Shown only once something of theirs is listed.
 */
export default async function OrganizerPage({ params }: Props) {
  const { organizer, locale } = await organizerOf(params);

  if (!organizer) {
    notFound();
  }

  const t = await getTranslations('discovery');
  const language = languageOf(locale);
  // A side column only when there is something to put in it, or the cards are squeezed beside
  // an empty one (decision 882).
  const hasAside = Boolean(organizer.about) || organizer.links.length > 0;

  return (
    <main className="flex w-full flex-1 flex-col">
      <StructuredData data={organizerStructuredData(organizer, language)} />
      <ProfileHeader
        brand={organizer.brandColor}
        eyebrow={t('kinds.organiser')}
        media={<OrganiserAvatar logoUrl={organizer.logoUrl} name={organizer.name} />}
        seed={organizer.slug}
        title={organizer.name}
      />
      <div
        className={`mx-auto grid w-full max-w-site gap-10 px-4 py-10 sm:px-8 sm:py-14 ${
          hasAside ? 'lg:grid-cols-[1fr_18rem]' : ''
        }`}
      >
        <ProfileEvents
          layout={hasAside ? 'beside' : 'grid'}
          query={{ organizer: organizer.slug }}
          title={t('organiserEvents')}
        />
        {hasAside && (
          <aside className="flex flex-col gap-6 lg:order-first lg:col-start-2 lg:row-start-1">
            {organizer.about && (
              <section className="flex flex-col gap-2">
                <Heading level={2} className="text-base font-semibold plain-heading">
                  {t('about')}
                </Heading>
                <Paragraph className="whitespace-pre-line text-pretty text-muted">
                  {organizer.about}
                </Paragraph>
              </section>
            )}
            {organizer.links.length > 0 && (
              <section className="flex flex-col gap-2">
                <Heading level={2} className="text-base font-semibold plain-heading">
                  {t('links')}
                </Heading>
                <ul className="flex flex-col gap-1">
                  {organizer.links.map((link) => (
                    <li key={link}>
                      <a
                        className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline"
                        href={link}
                        rel="noopener noreferrer ugc"
                        target="_blank"
                      >
                        {hostOf(link)}
                        <ArrowUpRightFromSquare aria-hidden className="size-3.5 text-muted" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        )}
      </div>
    </main>
  );
}
