import { Check } from '@gravity-ui/icons';
import { EVENT_TYPES, type Language, type PublicCity } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { getTranslations } from 'next-intl/server';

import { Link } from '../../i18n/navigation';
import { DATE_PRESETS, filtersHref, priceBands, type Filters } from '../../lib/event-filters';

import { FilterMenu } from './filter-menu';

type Choice = { label: string; change: Partial<Filters>; isActive: boolean };

type MenuArgs = { label: string; filters: Filters; choices: Choice[] };

/**
 * One filter: a pill, and its choices as links. Links, not controls, so a filter works before any
 * JavaScript has loaded, a filtered list can be shared, and the back button undoes a choice
 * (decision 529). The first choice is "any", which is what the pill's own label already says.
 */
function Filter({ label, filters, choices }: MenuArgs) {
  const [any, ...rest] = choices;
  const chosen = rest.find(({ isActive }) => isActive)?.label ?? null;

  return (
    <FilterMenu chosen={chosen} label={label}>
      <ul aria-label={label} className="flex flex-col">
        {[any, ...rest]
          .flatMap((choice) => (choice ? [choice] : []))
          .map(({ label: text, change, isActive }) => (
            <li key={text}>
              <Link
                aria-current={isActive ? 'true' : undefined}
                className={`flex min-h-10 items-center justify-between gap-4 rounded-lg px-3 text-sm outline-none hover:bg-default focus-visible:ring-2 focus-visible:ring-focus ${isActive ? 'font-semibold' : ''}`}
                href={filtersHref(filters, change)}
                scroll={false}
              >
                {text}
                {isActive && <Check aria-hidden className="size-4 shrink-0 text-accent" />}
              </Link>
            </li>
          ))}
      </ul>
    </FilterMenu>
  );
}

export type FilterBarProps = {
  filters: Filters;
  cities: PublicCity[];
  /** The currencies of the events on show, which decide the price bands offered. */
  currencies: string[];
  language: Language;
};

export async function FilterBar({ filters, cities, currencies, language }: FilterBarProps) {
  const t = await getTranslations('discovery');
  const isFiltered = Boolean(filters.when ?? filters.city ?? filters.category ?? filters.price);
  const listed = cities.filter(
    ({ upcomingCount, slug }) => upcomingCount > 0 || slug === filters.city,
  );

  return (
    <nav aria-label={t('filters')} className="relative flex flex-wrap items-center gap-2">
      <Filter
        filters={filters}
        label={t('when')}
        choices={[
          { label: t('anyDate'), change: { when: undefined }, isActive: !filters.when },
          ...DATE_PRESETS.map((when) => ({
            label: t(`dates.${when}`),
            change: { when },
            isActive: filters.when === when,
          })),
        ]}
      />
      <Filter
        filters={filters}
        label={t('where')}
        choices={[
          { label: t('anywhere'), change: { city: undefined }, isActive: !filters.city },
          ...listed.map(({ slug, name, nameNe }) => ({
            label: language === 'ne' ? nameNe : name,
            change: { city: slug },
            isActive: filters.city === slug,
          })),
        ]}
      />
      <Filter
        filters={filters}
        label={t('what')}
        choices={[
          { label: t('everything'), change: { category: undefined }, isActive: !filters.category },
          ...EVENT_TYPES.filter((type) => type !== 'OTHER').map((category) => ({
            label: t(`categories.${category}`),
            change: { category },
            isActive: filters.category === category,
          })),
        ]}
      />
      <Filter
        filters={filters}
        label={t('price')}
        choices={[
          { label: t('anyPrice'), change: { price: undefined }, isActive: !filters.price },
          { label: t('free'), change: { price: 'free' }, isActive: filters.price === 'free' },
          ...priceBands(currencies).map(({ value, amountMinor, currency }) => ({
            label: t('under', { price: formatMoney({ amountMinor, currency }) }),
            change: { price: value },
            isActive: filters.price === value,
          })),
        ]}
      />
      {isFiltered && (
        <Link
          className="flex min-h-10 items-center rounded-full px-3 text-sm font-medium text-muted underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-focus"
          href={filtersHref({ q: filters.q })}
          scroll={false}
        >
          {t('clearFilters')}
        </Link>
      )}
    </nav>
  );
}
