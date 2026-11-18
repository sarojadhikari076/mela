import { Paragraph } from '@heroui/react';
import { EVENT_TYPES, languageOf } from '@mela/contracts';
import { artworkGradient } from '@mela/ui';
import { connection } from 'next/server';
import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '../../i18n/navigation';
import { getCities } from '../../lib/discovery';
import { filtersHref } from '../../lib/event-filters';

import { DiscoverySection } from './event-list';

const TILES =
  '-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5';
const TILE =
  'lift press flex min-h-24 w-40 shrink-0 snap-start flex-col justify-end rounded-xl p-4 text-white outline-none focus-visible:ring-2 focus-visible:ring-focus sm:w-auto';

/** Cities with something on, busiest first, each a colour of its own and its count. */
export async function CityTiles() {
  await connection();

  const [cities, t, language] = await Promise.all([
    getCities().catch(() => []),
    getTranslations('discovery'),
    getLocale().then(languageOf),
  ]);
  const busy = cities.filter(({ upcomingCount }) => upcomingCount > 0);

  if (busy.length === 0) {
    return null;
  }

  return (
    <DiscoverySection title={t('byCity')}>
      <ul aria-label={t('byCity')} className={TILES}>
        {busy.map(({ slug, name, nameNe, upcomingCount }) => (
          <li key={slug} className="contents">
            <Link
              className={TILE}
              href={`/cities/${slug}`}
              style={{ backgroundImage: artworkGradient(slug) }}
            >
              <Paragraph className="text-lg font-semibold text-inherit">
                {language === 'ne' ? nameNe : name}
              </Paragraph>
              <Paragraph size="sm" className="text-white/85">
                {t('upcoming', { count: upcomingCount })}
              </Paragraph>
            </Link>
          </li>
        ))}
      </ul>
    </DiscoverySection>
  );
}

/** Every kind of event, as a link into the listing filtered to it. */
export async function CategoryTiles() {
  const t = await getTranslations('discovery');

  return (
    <DiscoverySection title={t('byCategory')}>
      <ul aria-label={t('byCategory')} className={TILES}>
        {EVENT_TYPES.filter((type) => type !== 'OTHER').map((category) => (
          <li key={category} className="contents">
            <Link
              className={`${TILE} min-h-20`}
              href={filtersHref({}, { category })}
              style={{ backgroundImage: artworkGradient(category) }}
            >
              <Paragraph className="font-semibold text-inherit">
                {t(`categories.${category}`)}
              </Paragraph>
            </Link>
          </li>
        ))}
      </ul>
    </DiscoverySection>
  );
}
