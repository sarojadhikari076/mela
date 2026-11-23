import { chipVariants } from '@heroui/react';
import { EVENT_TYPES, languageOf, type PublicEventCard } from '@mela/contracts';
import { connection } from 'next/server';
import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '../../i18n/navigation';
import { getCities } from '../../lib/discovery';
import { filtersHref } from '../../lib/event-filters';

const CHIP = chipVariants({ size: 'lg', variant: 'secondary' });

/**
 * A row of chip links: one line that scrolls on a phone, so no chip ever wraps (decision 787).
 * `scroll-px-4` keeps the first chip on the page's gutter, where a snap would otherwise pull it
 * to the screen's edge (decision 882).
 */
const ROW =
  'relative -mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0';

type ChipLink = { href: string; label: string };

type ChipRowProps = { label: string; links: readonly ChipLink[] };

function ChipRow({ label, links }: ChipRowProps) {
  return (
    <ul aria-label={label} className={ROW}>
      {links.map(({ href, label: text }) => (
        <li key={href} className="shrink-0 snap-start">
          <Link
            className={`${CHIP.base()} min-h-10 whitespace-nowrap transition-colors hover:bg-default-hover`}
            href={href}
          >
            <span className={CHIP.label()}>{text}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Cities with something on, busiest first, in the page's language. Empty if they can't be read.
 * Made on request: the build prerenders with no API, and a read that throws there fails the build.
 */
async function busyCities() {
  await connection();

  const [cities, language] = await Promise.all([
    getCities().catch(() => []),
    getLocale().then(languageOf),
  ]);

  return cities
    .filter(({ upcomingCount }) => upcomingCount > 0)
    .sort((a, b) => b.upcomingCount - a.upcomingCount)
    .map(({ slug, name, nameNe, upcomingCount, countryCode }) => ({
      slug,
      name: language === 'ne' ? nameNe : name,
      count: upcomingCount,
      countryCode,
    }));
}

export type NearbyCitiesProps = { countryCode: string; except: string };

/** Other cities in the same country with something on, for a city page with nothing of its own. */
export async function NearbyCities({ countryCode, except }: NearbyCitiesProps) {
  const [t, cities] = await Promise.all([getTranslations('discovery'), busyCities()]);
  const nearby = cities.filter((city) => city.countryCode === countryCode && city.slug !== except);

  if (nearby.length === 0) {
    return null;
  }

  return (
    <ChipRow
      label={t('byCity')}
      links={nearby.map(({ slug, name, count }) => ({
        href: `/cities/${slug}`,
        label: t('cityCount', { city: name, count }),
      }))}
    />
  );
}

/**
 * Under the hero's search: when and how much, never where. The cities are the browse rows' own
 * (`BrowseLinks`), so the page names each city once.
 */
export async function QuickLinks() {
  const t = await getTranslations('discovery');

  return (
    <ChipRow
      label={t('quickLinks')}
      links={[
        { href: filtersHref({}, { when: 'today' }), label: t('dates.today') },
        { href: filtersHref({}, { when: 'weekend' }), label: t('dates.weekend') },
        { href: filtersHref({}, { price: 'free' }), label: t('free') },
      ]}
    />
  );
}

export type BrowseLinksProps = { events: readonly PublicEventCard[] };

/**
 * Every city with something on, and every kind of event on sale, busiest first, as links into
 * the listing. "Something else" is never a way to browse, and a kind with nothing on is left out.
 */
export async function BrowseLinks({ events }: BrowseLinksProps) {
  const [t, cities] = await Promise.all([getTranslations('discovery'), busyCities()]);
  const counts = new Map<string, number>();

  for (const { category } of events) {
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }

  const categories = EVENT_TYPES.filter((type) => type !== 'OTHER' && counts.has(type)).sort(
    (a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0),
  );

  if (cities.length === 0 && categories.length === 0) {
    return null;
  }

  return (
    <nav aria-label={t('browse')} className="flex flex-col gap-3">
      <ChipRow
        label={t('byCity')}
        links={cities.map(({ slug, name, count }) => ({
          href: `/cities/${slug}`,
          label: t('cityCount', { city: name, count }),
        }))}
      />
      <ChipRow
        label={t('byCategory')}
        links={categories.map((category) => ({
          href: filtersHref({}, { category }),
          label: t(`categories.${category}`),
        }))}
      />
    </nav>
  );
}
