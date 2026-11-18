import { Calendar, Magnifier } from '@gravity-ui/icons';
import { Button, buttonVariants, Heading, Paragraph } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';

import { EventList } from '../../../../components/discovery/event-list';
import { FilterBar } from '../../../../components/discovery/filter-bar';
import { LoadError } from '../../../../components/discovery/load-error';
import { SearchBox } from '../../../../components/discovery/search-box';
import { Link } from '../../../../i18n/navigation';
import { getCities, tryEvents } from '../../../../lib/discovery';
import { listStructuredData, StructuredData } from '../../../../lib/discovery-structured-data';
import {
  addressParams,
  filtersHref,
  listingZone,
  readFilters,
  toApiQuery,
} from '../../../../lib/event-filters';
import { pageAddresses } from '../../../../lib/page-alternates';

type Props = PageProps<'/[locale]/events'>;

/**
 * Allowed to block, so the results are in the page itself rather than streamed in behind a
 * placeholder: a streamed section is swapped in by a script, and the filters must work without one
 * (decision 529). Every read is the minute-long cache, so the wait is short.
 */
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: languageOf(locale), namespace: 'discovery' });

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    ...pageAddresses('/events', locale),
  };
}

/**
 * The filters and results, read from the address. Filters render on the server as links, and the
 * search box is a GET form, so the page works before JavaScript loads (decision 529).
 */
async function Results({ searchParams }: Pick<Props, 'searchParams'>) {
  const filters = readFilters(await searchParams);

  // "Today" and "this week" are read from the clock, so this renders for each request.
  await connection();

  const [cities, t, language] = await Promise.all([
    // Without cities the filters still work, by what the address already says.
    getCities().catch(() => []),
    getTranslations('discovery'),
    getLocale().then(languageOf),
  ]);
  const city = cities.find(({ slug }) => slug === filters.city);
  const query = toApiQuery(filters, {
    now: new Date(),
    timeZone: city?.timezone ?? listingZone(language),
  });
  const list = await tryEvents(query);
  const { items, nextCursor } = list ?? { items: [], nextCursor: null };
  // Bands in the currencies on show, and in the chosen band's own, so it can be seen and undone.
  const currencies = [
    ...items.flatMap(({ fromPrice }) => (fromPrice ? [fromPrice.currency] : [])),
    ...(filters.price?.startsWith('under-') ? [filters.price.slice(-3)] : []),
  ];
  const isFiltered = Object.keys(filters).some((key) => key !== 'cursor');

  return (
    <>
      {/* One row where it fits: the search, then the filters. On a phone, the search and a
          button that opens the filters in a sheet (decision 610). */}
      <div className="flex flex-wrap items-center gap-2">
        <form
          action={language === 'ne' ? '/ne/events' : '/events'}
          className="flex min-w-0 flex-1 basis-56 gap-2"
          method="get"
          role="search"
        >
          {/* The other filters ride along, so a search keeps the city and date already chosen. */}
          {addressParams({ ...filters, q: undefined, cursor: undefined }).map(([key, value]) => (
            <input key={key} name={key} type="hidden" value={value} />
          ))}
          <SearchBox
            defaultValue={filters.q ?? ''}
            label={t('searchLabel')}
            placeholder={t('searchPlaceholder')}
          />
          <Button
            isIconOnly
            aria-label={t('searchAction')}
            className="min-h-12 min-w-12"
            type="submit"
            variant="secondary"
          >
            <Magnifier aria-hidden />
          </Button>
        </form>
        <FilterBar cities={cities} currencies={currencies} filters={filters} language={language} />
      </div>
      {list === null ? (
        <LoadError />
      ) : items.length === 0 ? (
        <EmptyState icon={Calendar} size="lg" title={t('noResults')}>
          {t('noResultsBody')}
          {isFiltered && (
            <Link
              className={buttonVariants({
                variant: 'secondary',
                className: 'mx-auto mt-4 flex w-fit',
              })}
              href="/events"
            >
              {t('clearFilters')}
            </Link>
          )}
        </EmptyState>
      ) : (
        <>
          <StructuredData data={listStructuredData(items, language)} />
          <EventList events={items} label={t('title')} language={language} />
          {nextCursor && (
            <Link
              className={buttonVariants({ variant: 'secondary', className: 'self-center' })}
              href={filtersHref(filters, { cursor: nextCursor })}
            >
              {t('moreEvents')}
            </Link>
          )}
        </>
      )}
    </>
  );
}

export default function EventsPage({ searchParams }: Props) {
  const t = useTranslations('discovery');

  return (
    <main className="mx-auto flex w-full max-w-site flex-1 flex-col gap-6 px-4 py-10 sm:px-8 sm:py-14">
      <div className="flex flex-col gap-2">
        <Heading level={1} className="text-4xl leading-none text-balance sm:text-5xl">
          {t('title')}
        </Heading>
        <Paragraph className="max-w-2xl text-lg text-pretty text-muted">{t('lead')}</Paragraph>
      </div>
      <Results searchParams={searchParams} />
    </main>
  );
}
