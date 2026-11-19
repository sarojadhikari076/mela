import { ArrowRight, Magnifier } from '@gravity-ui/icons';
import { Heading, inputVariants, Paragraph, Skeleton } from '@heroui/react';
import type { Metadata } from 'next';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { QuickLinks } from '../../../components/discovery/browse-links';
import { EventListSkeleton } from '../../../components/discovery/event-list';
import { HeroPoster, HomeShelves } from '../../../components/discovery/home-sections';
import { HeroSection } from '../../../components/hero-section';
import { Link } from '../../../i18n/navigation';
import { pageAddresses } from '../../../lib/page-alternates';

/** Each language's home names itself as canonical, so `/ne` is no longer folded into `/`. */
export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;

  return pageAddresses('/', locale);
}

function PosterSkeleton() {
  const t = useTranslations('home');

  return (
    <Skeleton
      aria-label={t('loadingNext')}
      className="aspect-3/2 rounded-xl sm:aspect-2/1 lg:aspect-4/5"
    />
  );
}

/**
 * Search, above the fold: a plain GET form into What's on, so it works before any script has
 * loaded, and the listing's own instant search takes over from there (decision 529).
 */
function HomeSearch() {
  const t = useTranslations('home');
  const locale = useLocale();

  return (
    <form
      action={locale === 'ne' ? '/ne/events' : '/events'}
      className="relative w-full max-w-xl"
      method="get"
      role="search"
    >
      <Magnifier
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted"
      />
      <input
        aria-label={t('searchLabel')}
        className={inputVariants({ className: 'h-12 w-full pl-11 text-base' })}
        name="q"
        placeholder={t('searchPlaceholder')}
        type="search"
      />
    </form>
  );
}

/** The ways an organiser or a venue starts, in one box at the foot of the page. */
function ForOrganisers() {
  const t = useTranslations('home');
  const rows = [
    { href: '/organisers', question: t('organiserTitle'), action: t('organiserAction') },
    { href: '/palaces', question: t('palaceTitle'), action: t('palaceAction') },
  ] as const;

  return (
    <aside
      aria-label={t('forOrganisers')}
      className="reveal divide-y divide-separator rounded-xl border border-separator"
    >
      {/*
       * One row that wraps: the question gives way down to 12rem, the link never shrinks, and
       * it moves under the question only when the two don't fit side by side (decision 883).
       */}
      {rows.map(({ href, question, action }) => (
        <div
          key={href}
          className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 p-5 sm:p-6"
        >
          <Paragraph className="min-w-0 grow basis-48 font-semibold">{question}</Paragraph>
          <Link
            className="inline-flex min-h-11 shrink-0 items-center gap-2 font-medium whitespace-nowrap text-foreground text-link"
            href={href}
          >
            {action}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      ))}
    </aside>
  );
}

export default function HomePage() {
  const t = useTranslations('home');
  const discovery = useTranslations('discovery');

  return (
    <main className="flex w-full flex-1 flex-col">
      {/* The organisers' hero, so crossing between the two feels like one site. On a phone it
          takes its own height, so the first shelf shows above the fold. */}
      <HeroSection compactAuto>
        <div className="flex min-w-0 flex-col gap-5">
          <Heading level={1} className="text-4xl leading-[1.0] text-balance sm:text-6xl">
            {t('title')}
          </Heading>
          <Paragraph className="max-w-xl text-xl text-pretty text-muted max-sm:hidden">
            {t('lead')}
          </Paragraph>
          <HomeSearch />
          <Suspense fallback={<div className="h-10" />}>
            <QuickLinks />
          </Suspense>
        </div>
        <Suspense fallback={<PosterSkeleton />}>
          <HeroPoster />
        </Suspense>
      </HeroSection>
      <div className="mx-auto flex w-full max-w-site flex-1 flex-col gap-12 px-4 py-10 sm:px-8 sm:py-16">
        <Suspense fallback={<EventListSkeleton label={discovery('loading')} layout="shelf" />}>
          <HomeShelves />
        </Suspense>
        <ForOrganisers />
      </div>
    </main>
  );
}
